import {
  createApi,
  FetchBaseQueryError,
  MutationDefinition,
  QueryDefinition,
  TagDescription,
} from '@reduxjs/toolkit/query/react';

import type { Dialog, Message } from '@/types/messages';
import { getSocket } from '@/utils/socket';

import { baseQuery } from './baseQuery';

// Типы для сокетных сообщений
interface SocketMessage {
  from: string;
  to: string;
  message: string;
  timestamp: string;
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
  sender: { id: 0, username: data.from },
  receiver: { id: 0, username: data.to },
  createdAt: data.timestamp,
});

// Функция для создания нового диалога из сокета
const createDialogFromSocket = (data: SocketMessage): Dialog => ({
  id: Date.now().toString(),
  sender: { id: 0, username: data.from },
  receiver: { id: 0, username: data.to },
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

      // Используем только userId для кэширования
      serializeQueryArgs: ({ queryArgs }) => queryArgs.userId.toString(),

      // Логика объединения данных для пагинации
      merge: (currentCache, incomingData, { arg }) => {
        const normalizedPage = normalizePage(arg.page);

        if (normalizedPage > 1) {
          // Добавляем новые сообщения к существующим
          currentCache.messages = [...currentCache.messages, ...incomingData.messages];
        } else {
          // Заменяем все сообщения для первой страницы
          currentCache.messages = [...incomingData.messages];
        }

        // Обновляем пагинацию
        currentCache.pagination = { ...incomingData.pagination };
      },

      merge: (cache, incoming) => {
        cache.messages = [...incoming.messages, ...cache.messages];
        cache.pagination = incoming.pagination;
        console.log('cache', cache.messages);
      },

      forceRefetch: ({ currentArg, previousArg }) =>
        currentArg?.userId !== previousArg?.userId || currentArg?.page !== previousArg?.page,
      async onCacheEntryAdded({ userId }, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        try {
          await cacheDataLoaded;
          const socket = getSocket();

          // Обработчик новых сообщений
          messageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              const newMessage = createMessageFromSocket(data);
              draft.messages.push(newMessage);
            });
          };

          // Обработчик обновления чата
          updateChatHandler = (data: SocketChatUpdate) => {
            if (data.companionId === arg.userId) {
              updateCachedData((draft) => {
                // Только добавляем новые сообщения, не перезаписываем весь массив
                data.messages.forEach((newMsg) => {
                  if (!draft.messages.some((existingMsg) => existingMsg.id === newMsg.id)) {
                    draft.messages.unshift(newMsg); // Добавляем в начало
                  }
                });
              });
            }
          };

          // Подписка на события
          socket.on('message', messageHandler);
          //  socket.on('update_chat', updateChatHandler);
          socket.emit('join_chat', { companionId: userId });

          // Ожидание удаления кэша для очистки подписок
          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in conversation socket handler:', error);
        } finally {
          // Очистка подписок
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
        currentCache.dialogs = [...currentCache.dialogs, ...newCache.dialogs];
        currentCache.pagination = { ...newCache.pagination };
      },

      // Принудительная перезагрузка при изменении параметров
      forceRefetch({ currentArg, previousArg }) {
        return currentArg?.page !== previousArg?.page || currentArg?.limit !== previousArg?.limit;
      },

      // Подписка на сокетные события для диалогов
      async onCacheEntryAdded(_arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        let messageHandler: (data: SocketMessage) => void;

        try {
          await cacheDataLoaded;
          const socket = getSocket();

          // Обработчик новых сообщений в диалогах
          messageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              const newDialog = createDialogFromSocket(data);

              // Проверяем, есть ли уже диалог с этим пользователем
              const existingIndex = draft.dialogs.findIndex(
                (dialog) => dialog.sender.username === data.from || dialog.receiver.username === data.from,
              );

              if (existingIndex !== -1) {
                // Обновляем существующий диалог
                draft.dialogs[existingIndex] = {
                  ...draft.dialogs[existingIndex],
                  lastMessage: data.message,
                  createdAt: data.timestamp,
                };
              } else {
                // Добавляем новый диалог в начало
                draft.dialogs.unshift(newDialog);
              }
            });
          };

          // Подписка на событие
          socket.on('message', messageHandler);

          // Ожидание удаления кэша
          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in dialogs socket handler:', error);
        } finally {
          // Очистка подписки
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

      // Инвалидация тегов для обновления данных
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
