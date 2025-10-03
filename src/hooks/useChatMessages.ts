// hooks/useChatMessages.ts
import { skipToken } from '@reduxjs/toolkit/query';
import { useMemo, useRef, useState } from 'react';

import { useGetConversationQuery } from '@/store/messagesApi';

export function useChatMessages(userId: number | null, page: number) {
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const parentRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, error } = useGetConversationQuery(userId ? { userId, page } : skipToken, {
    refetchOnMountOrArgChange: true,
  });

  const messages = useMemo(() => (data?.messages ? [...data.messages].reverse() : []), [data?.messages]);

  return {
    parentRef,
    messages,
    pagination: data?.pagination,
    isLoading,
    isError,
    error,
    shouldScrollToBottom,
    setShouldScrollToBottom,
    isLoadingMore,
    setIsLoadingMore,
  };
}
