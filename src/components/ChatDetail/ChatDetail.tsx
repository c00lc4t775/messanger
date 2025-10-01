import { skipToken } from '@reduxjs/toolkit/query';
import { FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { Button, Divider, Input, message as antdMessage, Space, Spin } from 'antd';
import { FC, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';

import { MessagesList } from '@/components/MessagesItem';
import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';
import { useUser } from '@/hooks/useUser';
import { useGetConversationQuery, useSendMessageMutation } from '@/store/messagesApi';

import styles from './ChatDetail.module.scss';

const ChatDetail: FC = () => {
  const { id } = useParams<{ id: string }>();
  const userId = id ? Number(id) : null;
  const user = useUser();
  const currentUser = user?.username;

  const [page, setPage] = useState(1);
  const [inputValue, setInputValue] = useState('');
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const {
    data: conversationData,
    isLoading,
    isError,
    error,
    isFetching,
  } = useGetConversationQuery(userId ? { userId, page } : skipToken, {
    refetchOnFocus: false,
    refetchOnReconnect: false,
    refetchOnMountOrArgChange: false,
  });

  const [sendMessage] = useSendMessageMutation();

  const messages = conversationData?.messages ? [...conversationData.messages].reverse() : [];

  const hasNextPage = conversationData ? page < conversationData.pagination.totalPages : false;

  const handleLoadMore = () => {
    if (!isFetchingMore && hasNextPage) {
      setPage((prev) => prev + 1);
      setIsFetchingMore(true);
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim() || !userId) return;
    try {
      await sendMessage({ text: inputValue, receiverId: userId }).unwrap();
      setInputValue('');

      setTimeout(() => {
        if (parentRef.current) {
          parentRef.current.scrollTop = parentRef.current.scrollHeight;
        }
      }, 50);
    } catch {
      antdMessage.error('Failed to send message');
    }
  };

  const parentRef = useRef<HTMLDivElement>(null);

  if (!id) return <MessengerAbout />;
  if (userId === null || isNaN(userId)) return <div>Unavailable ID</div>;
  if (isLoading && page === 1) return <Spin size="large" />;
  if (isError) {
    const errorData = (error as FetchBaseQueryError)?.data;
    const errorMessage =
      errorData && typeof errorData === 'object' && errorData !== null && 'message' in errorData
        ? (errorData as { message: string }).message
        : 'error';
    return <div>{errorMessage}</div>;
  }
  if (!conversationData?.messages) return <div>No messages</div>;

  return (
    <div className={styles.chatLayout}>
      <div className={styles.chatWrapper}>
        <Divider className={styles.divider} />

        <div className={styles.messagesLayout}>
          <MessagesList
            messages={messages}
            onLoadMore={handleLoadMore}
            isLoading={isFetching}
            hasNextPage={hasNextPage}
            currentUser={currentUser}
            page={page}
          />
        </div>
      </div>

      <Space.Compact className={styles.inputBlock}>
        <Input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Type here..."
          onPressEnter={handleSend}
        />
        <Button type="primary" onClick={handleSend}>
          Send
        </Button>
      </Space.Compact>
    </div>
  );
};

export default ChatDetail;
