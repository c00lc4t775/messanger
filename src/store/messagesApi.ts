import { createApi, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import type { Dialog, Message } from '@/types/messages';
import { getSocket } from '@/utils/socket';

import { baseQuery } from './baseQuery';

interface SocketMessage {
  from: string;
  to: string;
  timestamp: string;
  message: string;
  senderId?: number;
  receiverId?: number;
  companionId?: number;
}

interface SocketChatUpdate {
  companionId: number;
  messages: Message[];
}

interface ConversationResponse {
  messages: Message[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// interface DialogsResponse {
//   dialogs: Dialog[];
//   pagination: {
//     total: number;
//     page: number;
//     limit: number;
//     totalPages: number;
//   };
// }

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

const createMessageFromSocket = (data: SocketMessage): Message => ({
  id: Date.now().toString(),
  text: data.message,
  sender: { id: data.senderId ?? 0, username: data.from },
  receiver: { id: data.receiverId ?? 0, username: data.to },
  createdAt: data.timestamp,
});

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

      serializeQueryArgs: ({ queryArgs }: any) => String(queryArgs.userId ?? 'unknown'),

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
        let newMessageHandler: ((data: SocketMessage) => void) | undefined;
        let updateChatHandler: ((data: SocketChatUpdate) => void) | undefined;

        try {
          await cacheDataLoaded;
          const socket = getSocket();

          // newMessageHandler = (data: SocketMessage) => {
          //   const belongsToConversation = (() => {
          //     if (typeof data.companionId === 'number') {
          //       return data.companionId === arg.userId;
          //     }
          //     if (typeof data.receiverId === 'number' && typeof data.senderId === 'number') {
          //       return data.receiverId === arg.userId || data.senderId === arg.userId;
          //     }

          //     if (String(arg.userId) === data.from || String(arg.userId) === data.to) {
          //       return true;
          //     }

          //     return false;
          //   })();

          //   if (!belongsToConversation) return;

          //   updateCachedData((draft) => {
          //     const newMessage = createMessageFromSocket(data);

          //     if (!Array.isArray(draft.messages)) draft.messages = [];
          //     draft.messages.push(newMessage);
          //   });

          //   // Обновляем диалоги при новом сообщении
          //   try {
          //     dispatch(
          //       messagesApi.util.updateQueryData('getDialogs', { page: 1, limit: 20 }, (draft) => {
          //         if (!draft || !Array.isArray(draft.dialogs)) return;

          //         const idx = draft.dialogs.findIndex(
          //           (d) =>
          //             d.sender.username === data.from ||
          //             d.receiver.username === data.from ||
          //             (data.senderId && (d.sender.id === data.senderId || d.receiver.id === data.senderId)),
          //         );
          //         const now = data.timestamp;
          //         if (idx !== -1) {
          //           draft.dialogs[idx] = {
          //             ...draft.dialogs[idx],
          //             lastMessage: data.message,
          //             createdAt: now,
          //           };

          //           const [dlg] = draft.dialogs.splice(idx, 1);
          //           draft.dialogs.unshift(dlg);
          //         } else {
          //           draft.dialogs.unshift(createDialogFromSocket(data));
          //         }
          //       }),
          //     );
          //   } catch (e) {
          //     console.error('Error updating dialogs from new message:', e);
          //   }
          // };

          updateChatHandler = (data: SocketChatUpdate) => {
            if (data.companionId === arg.userId) {
              updateCachedData((draft) => {
                draft.messages = [...data.messages];
              });
            }
          };

          socket.on('new_message', (message: Message) => {
            // console.log(payload);
            // TODO: update cacheDatat
            // TODO: update dialogs
            // (draft) => {
            // const messageDialog = draft.dialogs.find((dialog) => dialog.contact.username === message.sender.username )
            // messageDialog.lastMessage = message
            // return draft
            // }
          });

          socket.emit('join_chat', { companionId: arg.userId });

          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in conversation socket handler:', error);
        } finally {
          const socket = getSocket();
          if (newMessageHandler) socket.off('new_message', newMessageHandler);
          if (updateChatHandler) socket.off('update_chat', updateChatHandler);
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

      // merge: (currentCache, newCache) => {
      //   if (!currentCache.dialogs) currentCache.dialogs = [];
      //   currentCache.dialogs = [...currentCache.dialogs, ...(newCache.dialogs || [])];
      //   currentCache.pagination = { ...newCache.pagination };
      // },

      forceRefetch({ currentArg, previousArg }) {
        return currentArg?.page !== previousArg?.page || currentArg?.limit !== previousArg?.limit;
      },

      async onCacheEntryAdded(_arg, { updateCachedData, cacheDataLoaded, cacheEntryRemoved }) {
        let newMessageHandler: ((data: SocketMessage) => void) | undefined;

        try {
          await cacheDataLoaded;
          const socket = getSocket();

          newMessageHandler = (data: SocketMessage) => {
            updateCachedData((draft) => {
              // if (!draft.dialogs) draft.dialogs = [];

              const newDialog = createDialogFromSocket(data);

              const existingIndex = draft.findIndex(
                (dialog) =>
                  dialog.sender.username === data.from ||
                  dialog.receiver.username === data.from ||
                  (data.senderId && (dialog.sender.id === data.senderId || dialog.receiver.id === data.senderId)),
              );

              if (existingIndex !== -1) {
                draft[existingIndex] = {
                  ...draft[existingIndex],
                  lastMessage: data.message,
                  createdAt: data.timestamp,
                };

                const [dlg] = draft.splice(existingIndex, 1);
                draft.unshift(dlg);
              } else {
                draft.unshift(newDialog);
              }
            });
          };

          socket.on('new_message', newMessageHandler);

          await cacheEntryRemoved;
        } catch (error) {
          console.error('Error in dialogs socket handler:', error);
        } finally {
          const socket = getSocket();
          if (newMessageHandler) socket.off('new_message', newMessageHandler);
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
      // Убраны optimistic updates и onQueryStarted
      // Сообщение будет приходить через сокет new_message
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
  SocketChatUpdate,
  SocketMessage,
};
