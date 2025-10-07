import { skipToken } from '@reduxjs/toolkit/query';
import { FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { Button, Divider, Input, message as antdMessage, Spin } from 'antd';
import { FC, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';

import { MessagesList } from '@/components/MessagesItem';
import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';
import { useUser } from '@/hooks/useUser';
import { useGetConversationQuery, useSendMessageMutation } from '@/store/messagesApi';

import { ChatHeader } from '../ChatHeader';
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
  } = useGetConversationQuery(userId ? { userId, page } : skipToken, {});

  const [sendMessage] = useSendMessageMutation();

  useEffect(() => {
    if (!isFetching) {
      setIsFetchingMore(false);
    }
  }, [isFetching]);

  const messages = conversationData?.messages ? [...conversationData.messages].reverse() : [];
  const totalPage = conversationData?.pagination.totalPages;
  useEffect(() => {
    if (Number(totalPage) < page) {
      setPage(1);
    }
  });
  const hasNextPage = conversationData ? page < conversationData.pagination.totalPages : false;

  const handleLoadMore = () => {
    if (!isFetchingMore && hasNextPage) {
      setIsFetchingMore(true);
      setPage((prev) => prev + 0.5);
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim() || !userId) return;
    try {
      await sendMessage({ text: inputValue, receiverId: userId }).unwrap();
      setInputValue('');
    } catch {
      antdMessage.error('Failed to send message');
    }
  };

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
        <div className={styles.messagesLayout}>
          <ChatHeader userName={conversationData.messages} />
          <MessagesList
            messages={messages}
            onLoadMore={handleLoadMore}
            isLoading={isFetching}
            hasNextPage={hasNextPage}
            currentUser={currentUser}
          />
        </div>

        <div className={styles.inputBlock}>
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Type here..."
            onPressEnter={handleSend}
          />
          <Button type="primary" onClick={handleSend}>
            Send
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ChatDetail;
