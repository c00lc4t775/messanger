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
    getConversationRest: build.query<ConversationResponse, { userId: number; page?: number; limit?: number }>({
      query: ({ userId, page = 1, limit = 20 }) => ({
        url: '/messages/conversation',
        method: 'POST',
        body: { userId, page, limit },
      }),

      serializeQueryArgs: ({ queryArgs }) => queryArgs.userId,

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

          const messageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              const newMessage: Message = {
                id: Date.now(),
                text: data.message,
                sender: { id: 0, username: data.from },
                receiver: { id: 0, username: data.to },
                createdAt: data.timestamp,
              };
              draft.messages.push(newMessage);
            });
          };

          const updateChatHandler = (data: SocketChatUpdate) => {
            if (data.companionId === userId) {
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

          socket.on('message', messageHandler);
          //  socket.on('update_chat', updateChatHandler);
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

      merge: (currentCache, newCache) => {
        currentCache.dialogs = [...currentCache.dialogs, ...newCache.dialogs];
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
              draft.dialogs.unshift({
                id: Date.now(),
                sender: { id: 0, username: data.from },
                receiver: { id: 0, username: data.to },
                lastMessage: data.message,
                createdAt: data.timestamp,
              });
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

    sendMessage: build.mutation<void, { text: string; receiverId: number }>({
      queryFn: async ({ text, receiverId }) => {
        try {
          const socket = getSocket();
          socket.emit('send_message', { text, receiverId });
          return { data: undefined };
        } catch (error) {
          console.error('Error sending message:', error);
          const customError: FetchBaseQueryError = {
            status: 500,
            data: { message: error instanceof Error ? error.message : 'Failed to send message' },
          };
          return { error: customError };
        }
      },
      invalidatesTags: (result, error, { receiverId }) => [
        { type: 'Conversation', id: receiverId },
        { type: 'Dialogs', id: 'LIST' },
      ],
    }),

    refreshConversation: build.mutation<void, { userId: number }>({
      queryFn: () => ({ data: undefined }),
      invalidatesTags: (result, error, { userId }) => [{ type: 'Conversation', id: userId }],
    }),
  }),
});

export const {
  useGetConversationRestQuery,
  useSendMessageMutation,
  useGetDialogsQuery,
  useRefreshConversationMutation,
} = messagesApi;
