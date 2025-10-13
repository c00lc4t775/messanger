import { createApi, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import type { Dialog, Message } from '@/types/messages';
import { getSocket } from '@/utils/socket';

import { baseQuery } from './baseQuery';

interface ConversationResponse {
  messages: Message[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

type DialogsResponse = Dialog[];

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

const TAG_TYPES = {
  CONVERSATION: 'Conversation',
  DIALOGS: 'Dialogs',
} as const;

const normalizePage = (page?: number): number => page ?? 1;
const normalizeLimit = (limit?: number): number => limit ?? 20;

export const messagesApi = createApi({
  reducerPath: 'messagesApi',
  baseQuery,
  tagTypes: Object.values(TAG_TYPES),
  endpoints: (build) => ({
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

      serializeQueryArgs: ({ queryArgs }) => String(queryArgs.userId ?? 'unknown'),

      merge: (currentCache, incomingData, { arg }) => {
        const normalizedPage = normalizePage(arg.page);

        if (!currentCache.messages) currentCache.messages = [];
        if (!incomingData.messages) incomingData.messages = [];

        if (normalizedPage > 1) {
          currentCache.messages = [...currentCache.messages, ...incomingData.messages];
        } else {
          currentCache.messages = [...incomingData.messages];
        }

        currentCache.pagination = { ...incomingData.pagination };
      },

      forceRefetch: ({ currentArg, previousArg }) => {
        if (!currentArg || !previousArg) return true;
        return currentArg.userId !== previousArg.userId || currentArg.page !== previousArg.page;
      },

      async onCacheEntryAdded(arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved, dispatch }) {
        try {
          await cacheDataLoaded;
          const socket = getSocket();

          const handleNewMessage = (message: Message) => {
            const isCurrentChatMessage = message.sender.id === arg.userId || message.receiver.id === arg.userId;

            if (!isCurrentChatMessage) return;

            updateCachedData((draft) => {
              if (!Array.isArray(draft.messages)) draft.messages = [];

              const messageExists = draft.messages.some((m) => m.id === message.id);
              if (!messageExists) {
                draft.messages.push(message);
              }
            });

            dispatch(
              messagesApi.util.updateQueryData('getDialogs', { page: 1, limit: 20 }, (draft) => {
                if (!Array.isArray(draft)) return;

                const companionId = message.sender.id === arg.userId ? message.receiver.id : message.sender.id;

                const existingDialogIndex = draft.findIndex(
                  (dialog) => dialog.sender.id === companionId || dialog.receiver.id === companionId,
                );

                const updatedDialog: Dialog = {
                  id: companionId.toString(),
                  sender: message.sender,
                  receiver: message.receiver,
                  lastMessage: message.text,
                  createdAt: message.createdAt,
                };

                if (existingDialogIndex !== -1) {
                  draft.splice(existingDialogIndex, 1);
                  draft.unshift(updatedDialog);
                } else {
                  draft.unshift(updatedDialog);
                }
              }),
            );
          };

          const handleChatUpdate = (data: { companionId: number; messages: Message[] }) => {
            if (data.companionId === arg.userId) {
              updateCachedData((draft) => {
                draft.messages = [...data.messages];
              });
            }
          };

          socket.on('new_message', handleNewMessage);
          socket.on('update_chat', handleChatUpdate);

          socket.emit('join_chat', { companionId: arg.userId });

          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in conversation socket handler:', error);
        } finally {
          const socket = getSocket();
          socket.off('new_message');
          socket.off('update_chat');
        }
      },

      providesTags: (_result, _error, arg) => [{ type: TAG_TYPES.CONVERSATION, id: arg.userId }],
    }),

    getDialogs: build.query<DialogsResponse, GetDialogsArgs>({
      query: ({ page = 1, limit = 20 }) => ({
        url: '/messages/dialogs',
        method: 'POST',
        body: {
          page: normalizePage(page),
          limit: normalizeLimit(limit),
        },
      }),

      forceRefetch({ currentArg, previousArg }) {
        return currentArg?.page !== previousArg?.page || currentArg?.limit !== previousArg?.limit;
      },

      async onCacheEntryAdded(_arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        try {
          await cacheDataLoaded;
          const socket = getSocket();

          const handleNewMessage = (message: Message) => {
            updateCachedData((draft) => {
              if (!Array.isArray(draft)) return;

              const companionId = message.sender.id;

              const existingDialogIndex = draft.findIndex(
                (dialog) => dialog.sender.id === companionId || dialog.receiver.id === companionId,
              );

              const updatedDialog: Dialog = {
                id: companionId.toString(),
                sender: message.sender,
                receiver: message.receiver,
                lastMessage: message.text,
                createdAt: message.createdAt,
              };

              if (existingDialogIndex !== -1) {
                const [removedDialog] = draft.splice(existingDialogIndex, 1);
                draft.unshift({
                  ...removedDialog,
                  lastMessage: message.text,
                  createdAt: message.createdAt,
                });
              } else {
                draft.unshift(updatedDialog);
              }
            });
          };

          socket.on('new_message', handleNewMessage);
          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in dialogs socket handler:', error);
        } finally {
          const socket = getSocket();
          socket.off('new_message');
        }
      },

      providesTags: () => [{ type: TAG_TYPES.DIALOGS, id: 'LIST' }],
    }),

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
    }),

    refreshConversation: build.mutation<void, RefreshConversationArgs>({
      queryFn: () => ({ data: undefined }),
      invalidatesTags: (_result, _error, arg) => [{ type: TAG_TYPES.CONVERSATION, id: arg.userId }],
    }),
  }),
});

export const { useGetConversationQuery, useSendMessageMutation, useGetDialogsQuery, useRefreshConversationMutation } =
  messagesApi;

export type {
  ConversationResponse,
  DialogsResponse,
  GetConversationArgs,
  GetDialogsArgs,
  RefreshConversationArgs,
  SendMessageArgs,
};
