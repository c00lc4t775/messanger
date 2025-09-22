import ActionButton from '@assets/_Action button.svg?react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Avatar, Button, Divider, Input, message, Space, Spin } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import clsx from 'clsx';
import { FC, useEffect, useState } from 'react';
import { useMediaQuery } from 'react-responsive';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';

import { selectUser } from '@/store/userSlice';

import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';
import { useGetConversationRestQuery, useSendMessageMutation } from '@/store/messagesApi';
import { ConversationResponse, Message } from '@/types/messages';

import styles from './ChatDetail.module.scss';

const ChatDetail: FC = () => {
  const { id } = useParams<{ id: string }>();
  const userId = id ? Number(id) : null;
  const user = useSelector(selectUser);
  const currentUser = user?.username;

  const [page, setPage] = useState(1);
  const [newMessage, setNewMessage] = useState('');
  const limit = 20;
  const isMobile = useMediaQuery({ maxWidth: 600 });

  const {
    data: conversationData,
    isLoading,
    isError,
    error,
  } = useGetConversationRestQuery(userId ? { userId, limit, page } : skipToken, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  }) as { data: ConversationResponse | undefined; isLoading: boolean; isError: boolean; error: any };

  const [sendMessage] = useSendMessageMutation();

  useEffect(() => {
    if (conversationData?.pagination.totalPages) {
      setPage(conversationData.pagination.totalPages);
    }
    setNewMessage('');
  }, [id, conversationData?.pagination.totalPages]);

  const handleSend = async () => {
    if (!newMessage.trim() || !userId) return;

    try {
      const result = await sendMessage({ text: newMessage, receiverId: userId }).unwrap();
      // Убираем проверку на result?.message, так как она вызывает ошибку типизации
      setNewMessage('');
      message.success('Message sent');
    } catch (error: any) {
      const errorMessage = error?.data?.message || 'error';
      console.error('', errorMessage);
      message.error(`${errorMessage}`);
    }
  };

  if (!id) return <MessengerAbout />;
  if (userId === null || isNaN(userId)) return <div>unavalible ID </div>;
  if (isLoading && page === 1) return <Spin size="large" />;
  if (isError) return <div>{error?.data?.message || 'error'}</div>;

  return (
    <div className={styles.chatLayout}>
      <div className={styles.chatWrapper}>
        <Divider className={styles.divider} />

        <div className={styles.messagesLayout}>
          <Virtuoso
            data={conversationData?.messages ?? []}
            startReached={() => {
              if (!conversationData) return;
              if (page > 1) {
                setPage((prev) => prev - 1);
              }
            }}
            overscan={200}
            followOutput="auto"
            initialTopMostItemIndex={(conversationData?.messages?.length ?? 1) - 1}
            itemContent={(index, item: Message) => {
              const isCurrentUser = item.sender.username === currentUser;
              return (
                <div
                  key={index}
                  className={clsx(styles.messageRow, {
                    [styles.right]: isCurrentUser,
                    [styles.left]: !isCurrentUser,
                  })}
                >
                  {!isCurrentUser && <Avatar>{item.sender.username[0]}</Avatar>}
                  <div
                    className={clsx(styles.messageBubble, {
                      [styles.you]: isCurrentUser,
                      [styles.other]: !isCurrentUser,
                    })}
                  >
                    {!isCurrentUser && <div className={styles.senderName}>{item.sender.username}</div>}
                    <Paragraph className={styles.messageText}>{item.text}</Paragraph>
                    <div className={styles.messageMeta}>{new Date(item.createdAt).toLocaleString()}</div>
                  </div>
                </div>
              );
            }}
          />
        </div>
      </div>

      <Space.Compact className={styles.inputBlock}>
        <Input
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type here..."
          onPressEnter={handleSend}
        />
        <Button type="primary" onClick={handleSend} icon={<ActionButton />} />
      </Space.Compact>
    </div>
  );
};

export default ChatDetail;
