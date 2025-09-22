import { createApi, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import type { Dialog, Message } from '@/types/messages';

type SocketMessage = {
  from: string;
  to: string;
  message: string;
  timestamp: string;
};

type SocketChatUpdate = {
  companionId: number;
  messages: Message[];
};
import { getSocket } from '@/utils/socket';

import { baseQuery } from './baseQuery';

type ConversationResponse = {
  messages: Message[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

type DialogsResponse = {
  dialogs: Dialog[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export const messagesApi = createApi({
  reducerPath: 'messagesApi',
  baseQuery: baseQuery,
  tagTypes: ['Conversation', 'Dialogs'],
  endpoints: (build) => ({
    // Получение сообщений чата
    getConversationRest: build.query<ConversationResponse, { userId: number; page?: number; limit?: number }>({
      query: ({ userId, page = 1, limit = 20 }) => ({
        url: '/messages/conversation',
        method: 'POST',
        body: { userId, page, limit },
      }),

      // кэш на уровне userId
      serializeQueryArgs: ({ queryArgs }) => queryArgs.userId,

      merge: (cache, incoming, { arg }) => {
        const { page } = arg;
        if (page === 1) {
          cache.messages = incoming.messages;
        } else {
          const existingIds = new Set(cache.messages.map((m) => m.id));
          const newMessages = incoming.messages.filter((m) => !existingIds.has(m.id));
          cache.messages = [...cache.messages, ...newMessages].sort((a, b) => 
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        }
        cache.pagination = incoming.pagination;
      },

      forceRefetch: ({ currentArg, previousArg }) =>
        currentArg?.userId !== previousArg?.userId || currentArg?.page !== previousArg?.page,

      async onCacheEntryAdded({ userId }, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        try {
          await cacheDataLoaded;
          const socket = getSocket();

          const messageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              const newMessage: Message = {
                id: Date.now(), // временный ID до обновления с сервера
                text: data.message,
                sender: {
                  id: userId,
                  username: data.from
                },
                receiver: {
                  id: userId,
                  username: ''
                },
                createdAt: data.timestamp
              };
              if (!draft.messages.some((m) => m.text === newMessage.text && m.createdAt === newMessage.createdAt)) {
                draft.messages.push(newMessage);
                draft.messages.sort((a, b) => 
                  new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                );
              }
            });
          };

          const updateChatHandler = (data: SocketChatUpdate) => {
            if (data.companionId === userId) {
              updateCachedData((draft) => {
                draft.messages = data.messages;
              });
            }
          };

          socket.on('message', messageHandler);
          socket.on('update_chat', updateChatHandler);
          socket.emit('join_chat', { companionId: userId });

          await cacheEntryRemoved;
          socket.off('message', messageHandler);
          socket.off('update_chat', updateChatHandler);
        } catch (error) {
          console.error('Error in conversation socket handler:', error);
        }
      },

      providesTags: (_, __, { userId }) => [{ type: 'Conversation', id: userId }],
    }),

    getDialogs: build.query<DialogsResponse, { page?: number; limit?: number }>({
      query: ({ page = 1, limit = 20 }) => ({
        url: '/messages/dialogs',
        method: 'POST',
        body: { page, limit },
      }),

      // ключ кэша: только страница и лимит
      serializeQueryArgs: ({ queryArgs }) => {
        return `dialogs-${queryArgs.page || 1}-${queryArgs.limit || 20}`;
      },

      merge: (currentCache, newCache, { arg }) => {
        if (!currentCache) {
          return newCache;
        }

        if (arg?.page === 1) {
          currentCache.dialogs = newCache.dialogs;
        } else {
          const existingIds = new Set(currentCache.dialogs.map(d => d.id));
          currentCache.dialogs.push(...newCache.dialogs.filter(d => !existingIds.has(d.id)));
        }

        currentCache.pagination = newCache.pagination;
      },

      forceRefetch({ currentArg, previousArg }) {
        return currentArg?.page !== previousArg?.page || currentArg?.limit !== previousArg?.limit;
      },

      async onCacheEntryAdded(_arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        try {
          await cacheDataLoaded;
          const socket = getSocket();

          const messageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              const existingDialogIndex = draft.dialogs.findIndex(
                d => (d.sender.username === data.from && d.receiver.username === data.to) ||
                     (d.sender.username === data.to && d.receiver.username === data.from)
              );

              if (existingDialogIndex !== -1) {
                const existingDialog = draft.dialogs[existingDialogIndex];
                draft.dialogs.splice(existingDialogIndex, 1);
                draft.dialogs.unshift({
                  ...existingDialog,
                  lastMessage: data.message,
                  createdAt: data.timestamp
                });
              } else {
                draft.dialogs.unshift({
                  id: Date.now(),
                  lastMessage: data.message,
                  sender: {
                    id: 0,
                    username: data.from
                  },
                  receiver: {
                    id: 0,
                    username: data.to
                  },
                  createdAt: data.timestamp
                });
              }
            });
          };

          socket.on('message', messageHandler);

          await cacheEntryRemoved;
          socket.off('message', messageHandler);
        } catch (error) {
          console.error('Error in dialogs socket handler:', error);
        }
      },

      providesTags: () => [{ type: 'Dialogs', id: 'LIST' }],
    }),

    // Отправка сообщения через сокет
    sendMessage: build.mutation<void, { text: string; receiverId: number }>({
      queryFn: async ({ text, receiverId }) => {
        try {
          const socket = getSocket();
          socket.emit('send_message', { text, receiverId });
          return { data: void 0 };
        } catch (error) {
          console.error('Error sending message:', error);
          const customError: FetchBaseQueryError = {
            status: 500,
            data: {
              message: error instanceof Error ? error.message : 'Failed to send message'
            }
          };
          return { error: customError };
        }
      },
      invalidatesTags: (result, error, { receiverId }) => [
        { type: 'Conversation', id: receiverId },
        { type: 'Dialogs', id: 'LIST' }
      ],
    }),
  }),
});

export const { useGetConversationRestQuery, useSendMessageMutation, useGetDialogsQuery } = messagesApi;
