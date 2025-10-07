import { skipToken } from '@reduxjs/toolkit/query';
import { FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { Button, Divider, Input, message as antdMessage, Spin } from 'antd';
import { FC, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import { useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';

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
  const loaderRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  // const [isFetchingMore, setIsFetchingMore] = useState(false);

  // const [ref] = useInView({
  // onChange: (inView) => {
  //   if (inView) {
  //     console.log('hi');
  //   }
  // },
  // });

  const {
    data: conversationData,
    isLoading,
    isError,
    error,
    isFetching,
  } = useGetConversationQuery(userId ? { userId, page } : skipToken, {});

  const [sendMessage] = useSendMessageMutation();

  // useEffect(() => {
  //   if (!isFetching) {
  //     setIsFetchingMore(false);
  //   }
  // }, [isFetching]);

  const messages = conversationData?.messages ? [...conversationData.messages].reverse() : [];
  const totalPage = conversationData?.pagination.totalPages;

  // TODO: избавиться
  // useEffect(() => {
  //   if (Number(totalPage) < page) {
  //     setPage(1);
  //   }
  // });
  const hasNextPage = (totalPage && page < totalPage) || false;

  const handleLoadMore = () => {
    if (!isFetching && hasNextPage) {
      // setIsFetchingMore(true);
      setPage((prev) => prev + 1);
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

  console.log({ isVisible });
  useEffect(() => {
    console.log({ ref: loaderRef.current });
    const observer = new IntersectionObserver((entries) => {
      console.log({ entries });
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
        // setIsVisible(entry.isIntersecting);
      });
    });

    if (loaderRef.current) {
      console.log('observe');
      observer.observe(loaderRef.current);
    }

    // Cleanup function: disconnect the observer when the component unmounts
    return () => {
      if (loaderRef.current) {
        console.log('unobserve');

        observer.unobserve(loaderRef.current);
      }
    };
  }, []); // Empty dependency array ensures this runs only once on mount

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
          {/* <div ref={loaderRef}>loader</div> */}
          <ChatHeader userName={conversationData.messages} />
          {/* <MessagesList
            messages={messages}
            onLoadMore={handleLoadMore}
            isLoading={isFetching}
            hasNextPage={hasNextPage}
            currentUser={currentUser}loaderRef
          /> */}
          <Virtuoso
            data={conversationData.messages}
            itemContent={(_index, message) => <div style={{ padding: '16px' }}>{message.text}</div>}
            components={{
              Header: () => <div ref={loaderRef}>im Header</div>,
            }}
            initialTopMostItemIndex={conversationData.messages.length - 1}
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
