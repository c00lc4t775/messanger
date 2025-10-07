// src/services/messagesApi.ts
import { createApi, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import type { Dialog, Message } from '@/types/messages';
import { getSocket } from '@/utils/socket';

import { baseQuery } from './baseQuery';

// Типы для сокетных сообщений
interface SocketMessage {
  from: string; // username or maybe id as string
  to: string; // username or maybe id as string
  message: string;
  timestamp: string;
  // Опционально: если сервер может присылать id - поддерживаем
  senderId?: number;
  receiverId?: number;
  companionId?: number;
}

interface SocketChatUpdate {
  companionId: number;
  messages: Message[];
}

// Типы API ответов
interface ConversationResponse {
  messages: Message[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface DialogsResponse {
  dialogs: Dialog[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Типы для мутаций и запросов
type GetConversationArgs = {
  userId: number;
  page?: number;
  limit?: number;
};

type GetDialogsArgs = {
  page?: number;
  limit?: number;
};

type SendMessageArgs = {
  text: string;
  receiverId: number;
};

type RefreshConversationArgs = {
  userId: number;
};

// Константы для тегов
const TAG_TYPES = {
  CONVERSATION: 'Conversation',
  DIALOGS: 'Dialogs',
} as const;

// Вспомогательные функции
const normalizePage = (page?: number): number => page ?? 1;
const normalizeLimit = (limit?: number): number => limit ?? 20;

// Функция для создания нового сообщения из сокета
const createMessageFromSocket = (data: SocketMessage): Message => ({
  id: Date.now().toString(),
  text: data.message,
  // Если сервер отправил id — используем, иначе пытаемся положить username
  sender: { id: data.senderId ?? 0, username: data.from },
  receiver: { id: data.receiverId ?? 0, username: data.to },
  createdAt: data.timestamp,
});

// Функция для создания нового диалога из сокета
const createDialogFromSocket = (data: SocketMessage): Dialog => ({
  id: Date.now().toString(),
  sender: { id: data.senderId ?? 0, username: data.from },
  receiver: { id: data.receiverId ?? 0, username: data.to },
  lastMessage: data.message,
  createdAt: data.timestamp,
});

export const messagesApi = createApi({
  reducerPath: 'messagesApi',
  baseQuery,
  tagTypes: Object.values(TAG_TYPES),
  endpoints: (build) => ({
    // Запрос для получения переписки с пользователем
    getConversation: build.query<ConversationResponse, GetConversationArgs>({
      query: ({ userId, page = 1, limit = 20 }) => ({
        url: '/messages/conversation',
        method: 'POST',
        body: {
          userId,
          page: normalizePage(page),
          limit: normalizeLimit(limit),
        },
      }),

      // Ключ кэша — просто userId (строка)
      serializeQueryArgs: ({ queryArgs }: any) => String(queryArgs.userId ?? 'unknown'),

      // Логика объединения данных для пагинации
      merge: (currentCache, incomingData, { arg }) => {
        const normalizedPage = normalizePage(arg.page);

        // защита от отсутствия полей
        if (!currentCache.messages) currentCache.messages = [];
        if (!incomingData.messages) incomingData.messages = [];

        if (normalizedPage > 1) {
          // При пагинации добавляем в конец (старые сообщения)
          currentCache.messages = [...currentCache.messages, ...incomingData.messages];
        } else {
          // Первая страница — заменяем
          currentCache.messages = [...incomingData.messages];
        }

        currentCache.pagination = { ...incomingData.pagination };
      },

      // Перезагрузка при изменении userId или страницы
      forceRefetch: ({ currentArg, previousArg }) => {
        if (!currentArg || !previousArg) return true;
        return currentArg.userId !== previousArg.userId || currentArg.page !== previousArg.page;
      },

      // Подписка на сокетные события
      async onCacheEntryAdded(arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved, dispatch }) {
        let messageHandler: ((data: SocketMessage) => void) | undefined;
        let updateChatHandler: ((data: SocketChatUpdate) => void) | undefined;

        try {
          await cacheDataLoaded;
          const socket = getSocket();

          // Обработчик новых сообщений
          messageHandler = (data: SocketMessage) => {
            // Попытка определить, принадлежит ли сообщение текущему разговору
            const belongsToConversation = (() => {
              // если сервер присылает companionId / senderId/receiverId — используем их
              if (typeof data.companionId === 'number') {
                return data.companionId === arg.userId;
              }
              if (typeof data.receiverId === 'number' && typeof data.senderId === 'number') {
                // если текущий userId соответствует одному из участников — считаем, что сообщение может быть к чату
                return data.receiverId === arg.userId || data.senderId === arg.userId;
              }
              // fallback: сравнение по username (ненадёжно, но лучше чем ничего)
              // NOTE: если у тебя username не содержит число userId, эту проверку можно убрать
              if (String(arg.userId) === data.from || String(arg.userId) === data.to) {
                return true;
              }
              // иначе — не уверены, считаем, что сообщение не для этого разговора
              return false;
            })();

            if (!belongsToConversation) return;

            updateCachedData((draft) => {
              const newMessage = createMessageFromSocket(data);
              // guard
              if (!Array.isArray(draft.messages)) draft.messages = [];
              draft.messages.push(newMessage);
            });

            // Так же обновим dialogs (поднять диалог / обновить lastMessage)
            try {
              dispatch(
                messagesApi.util.updateQueryData('getDialogs', { page: 1, limit: 20 }, (draft) => {
                  // если нет draft — ничего не делаем
                  if (!draft || !Array.isArray(draft.dialogs)) return;
                  // Найдём диалог по sender/receiver username или id
                  const idx = draft.dialogs.findIndex(
                    (d) =>
                      d.sender.username === data.from ||
                      d.receiver.username === data.from ||
                      (data.senderId && (d.sender.id === data.senderId || d.receiver.id === data.senderId)),
                  );
                  const now = data.timestamp;
                  if (idx !== -1) {
                    draft.dialogs[idx] = {
                      ...draft.dialogs[idx],
                      lastMessage: data.message,
                      createdAt: now,
                    };
                    // поднять в начало
                    const [dlg] = draft.dialogs.splice(idx, 1);
                    draft.dialogs.unshift(dlg);
                  } else {
                    // вставляем новый диалог в начало
                    draft.dialogs.unshift(createDialogFromSocket(data));
                  }
                }),
              );
            } catch (e) {
              // не критично — log only
              // console.warn('Failed to update dialogs cache on incoming socket message', e);
            }
          };

          // Обработчик обновления чата (полный replace)
          updateChatHandler = (data: SocketChatUpdate) => {
            if (data.companionId === arg.userId) {
              updateCachedData((draft) => {
                draft.messages = [...data.messages];
              });
            }
          };

          socket.on('message', messageHandler);
          // socket.on('update_chat', updateChatHandler); // если сервер присылает отдельный эвент
          socket.emit('join_chat', { companionId: arg.userId });

          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in conversation socket handler:', error);
        } finally {
          const socket = getSocket();
          if (messageHandler) socket.off('message', messageHandler);
          if (updateChatHandler) socket.off('update_chat', updateChatHandler);
        }
      },

      providesTags: (_result, _error, arg) => [{ type: TAG_TYPES.CONVERSATION, id: arg.userId }],
    }),

    // Запрос для получения списка диалогов
    getDialogs: build.query<DialogsResponse, GetDialogsArgs>({
      query: ({ page = 1, limit = 20 }) => ({
        url: '/messages/dialogs',
        method: 'POST',
        body: {
          page: normalizePage(page),
          limit: normalizeLimit(limit),
        },
      }),

      // Объединение данных для пагинации
      merge: (currentCache, newCache) => {
        if (!currentCache.dialogs) currentCache.dialogs = [];
        currentCache.dialogs = [...currentCache.dialogs, ...(newCache.dialogs || [])];
        currentCache.pagination = { ...newCache.pagination };
      },

      // Принудительная перезагрузка при изменении параметров
      forceRefetch({ currentArg, previousArg }) {
        return currentArg?.page !== previousArg?.page || currentArg?.limit !== previousArg?.limit;
      },

      // Подписка на сокетные события для диалогов
      async onCacheEntryAdded(_arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        let messageHandler: ((data: SocketMessage) => void) | undefined;

        try {
          await cacheDataLoaded;
          const socket = getSocket();

          // Обработчик новых сообщений в диалогах
          messageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              if (!draft.dialogs) draft.dialogs = [];
              const newDialog = createDialogFromSocket(data);

              const existingIndex = draft.dialogs.findIndex(
                (dialog) =>
                  dialog.sender.username === data.from ||
                  dialog.receiver.username === data.from ||
                  (data.senderId && (dialog.sender.id === data.senderId || dialog.receiver.id === data.senderId)),
              );

              if (existingIndex !== -1) {
                draft.dialogs[existingIndex] = {
                  ...draft.dialogs[existingIndex],
                  lastMessage: data.message,
                  createdAt: data.timestamp,
                };
                // поднять в начало
                const [dlg] = draft.dialogs.splice(existingIndex, 1);
                draft.dialogs.unshift(dlg);
              } else {
                draft.dialogs.unshift(newDialog);
              }
            });
          };

          socket.on('message', messageHandler);

          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in dialogs socket handler:', error);
        } finally {
          const socket = getSocket();
          if (messageHandler) socket.off('message', messageHandler);
        }
      },

      providesTags: () => [{ type: TAG_TYPES.DIALOGS, id: 'LIST' }],
    }),

    // Мутация для отправки сообщения
    sendMessage: build.mutation<void, SendMessageArgs>({
      queryFn: async ({ text, receiverId }) => {
        try {
          const socket = getSocket();
          // отправляем через сокет
          socket.emit('send_message', { text, receiverId });
          return { data: undefined };
        } catch (error) {
          console.error('Error sending message:', error);

          const customError: FetchBaseQueryError = {
            status: 500,
            data: {
              message: error instanceof Error ? error.message : 'Failed to send message',
            },
          };

          return { error: customError };
        }
      },

      // Оптимистическое обновление кэша при отправке
      async onQueryStarted(args, { dispatch, queryFulfilled }) {
        const { text, receiverId } = args;
        const tempId = `temp-${Date.now()}`;

        // Создаём оптимистичное сообщение (sender id оставляем 0 — клиент должен заменить при подтверждении)
        const optimisticMessage: Message = {
          id: tempId,
          text,
          sender: { id: 0, username: 'me' }, // заменяй при необходимости
          receiver: { id: receiverId, username: String(receiverId) },
          createdAt: new Date().toISOString(),
        };

        // Патчим разговор конкретного пользователя (кэш ключ — userId = receiverId)
        const patchConversation = dispatch(
          messagesApi.util.updateQueryData('getConversation', { userId: receiverId, page: 1, limit: 20 }, (draft) => {
            if (!draft.messages) draft.messages = [];
            draft.messages.push(optimisticMessage);
          }),
        );

        // Патчим список диалогов (первая страница)
        const patchDialogs = dispatch(
          messagesApi.util.updateQueryData('getDialogs', { page: 1, limit: 20 }, (draft) => {
            if (!draft || !Array.isArray(draft.dialogs)) return;
            const now = optimisticMessage.createdAt;
            // Найдём диалог по receiverId (или username fallback)
            const idx = draft.dialogs.findIndex(
              (d) => d.receiver.id === receiverId || d.receiver.username === String(receiverId),
            );
            if (idx !== -1) {
              draft.dialogs[idx] = {
                ...draft.dialogs[idx],
                lastMessage: text,
                createdAt: now,
              };
              // поднять
              const [dlg] = draft.dialogs.splice(idx, 1);
              draft.dialogs.unshift(dlg);
            } else {
              // вставляем базовый диалог
              draft.dialogs.unshift({
                id: tempId,
                sender: { id: 0, username: 'me' },
                receiver: { id: receiverId, username: String(receiverId) },
                lastMessage: text,
                createdAt: now,
              } as unknown as Dialog);
            }
          }),
        );

        try {
          await queryFulfilled;
          // на успешную отправку можно дополнительно заменить temp-id на реальный,
          // если сервер присылает подтверждение через сокет — в обработчике сокета это сделаем.
        } catch (err) {
          // rollback
          patchConversation.undo();
          patchDialogs.undo();
        }
      },

      // Инвалидация тегов — на случай, если хочешь принудительно refetch
      invalidatesTags: (_result, _error, arg) => [
        { type: TAG_TYPES.CONVERSATION, id: arg.receiverId },
        { type: TAG_TYPES.DIALOGS, id: 'LIST' },
      ],
    }),

    // Мутация для принудительного обновления переписки
    refreshConversation: build.mutation<void, RefreshConversationArgs>({
      queryFn: () => ({ data: undefined }),
      invalidatesTags: (_result, _error, arg) => [{ type: TAG_TYPES.CONVERSATION, id: arg.userId }],
    }),
  }),
});

// Генерация хуков
export const { useGetConversationQuery, useSendMessageMutation, useGetDialogsQuery, useRefreshConversationMutation } =
  messagesApi;

// Экспорт типов для использования в других частях приложения
export type {
  ConversationResponse,
  DialogsResponse,
  GetConversationArgs,
  GetDialogsArgs,
  RefreshConversationArgs,
  SendMessageArgs,
  SocketChatUpdate,
  SocketMessage,
};
