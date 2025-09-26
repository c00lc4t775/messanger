import ActionButton from '@assets/_Action button.svg?react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Avatar, Button, Divider, Input, message, Space, Spin } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import clsx from 'clsx';
import { FC, useEffect, useRef, useState } from 'react';
import { useMediaQuery } from 'react-responsive';
import { useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';

import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';
import { useUser } from '@/hooks/useUser';
import { useGetConversationRestQuery, useSendMessageMutation } from '@/store/messagesApi';
import { Message } from '@/types/messages';

import styles from './ChatDetail.module.scss';

const ChatDetail: FC = () => {
  const { id } = useParams<{ id: string }>();
  const userId = id ? Number(id) : null;
  const user = useUser();
  const currentUser = user?.username;

  const [page, setPage] = useState(1);
  const [newMessage, setNewMessage] = useState('');
  const isMobile = useMediaQuery({ maxWidth: 600 });

  const {
    data: conversationData,
    isLoading,
    isError,
    error,
  } = useGetConversationRestQuery(userId ? { userId, page } : skipToken);

  const [sendMessage] = useSendMessageMutation();

  // Ссылка для отслеживания, была ли уже прокрутка вниз

  const handleSend = async () => {
    if (!newMessage.trim() || !userId) return;

    try {
      await sendMessage({ text: newMessage, receiverId: userId }).unwrap();
      setNewMessage('');
    } catch (error: any) {
      const errorMessage = error?.data?.message || 'error';
      console.error('', errorMessage);
      message.error(`${errorMessage}`);
    }
  };

  const handleEndReached = () => {
    // console.log('handleEndReached вызван');
    // console.log('Текущий page:', page);
    // console.log('conversationData:', conversationData);

    if (!conversationData) {
      console.log('conversationData отсутствует');
      return;
    }

    // console.log('totalPages:', conversationData.pagination.totalPages);

    if (page < conversationData.pagination.totalPages) {
      // console.log('Подгружаем следующую страницу...');
      setPage((prev) => {
        // console.log('Новая страница:', prev + 1);
        return prev + 1;
      });
    } else {
      console.log('Все страницы загружены');
    }
  };

  if (!id) return <MessengerAbout />;
  if (userId === null || isNaN(userId)) return <div>unavailable ID</div>;
  if (isLoading && page === 1) return <Spin size="large" />;
  if (isError) return <div>{error?.data?.message || 'error'}</div>;
  if (!conversationData?.messages) return <div>loading </div>;

  console.log({ conversationData });

  return (
    <div className={styles.chatLayout}>
      <div className={styles.chatWrapper}>
        <Divider className={styles.divider} />

        <div className={styles.messagesLayout}>
          <Virtuoso
            data={conversationData.messages}
            // endReached={handleEndReached}
            startReached={() => console.log('start ')}
            // totalCount={conversationData?.pagination.total} // можно убрать, если не нужно
            // overscan={0}
            initialTopMostItemIndex={conversationData.messages.length - 1}
            itemContent={(index, item: Message) => {
              return (
                <div className={styles.aboba} key={item.id}>
                  {item.text}
                </div>
              );
            }}
            // itemContent={(index, item: Message) => {
            //   const isCurrentUser = item.sender.username === currentUser;
            //   return (
            //     <div
            //       key={item.id}
            //       className={clsx(styles.messageRow, {
            //         [styles.right]: isCurrentUser,
            //         [styles.left]: !isCurrentUser,
            //       })}
            //     >
            //       {!isCurrentUser && <Avatar>{item.sender.username[0]}</Avatar>}
            //       <div
            //         className={clsx(styles.messageBubble, {
            //           [styles.you]: isCurrentUser,
            //           [styles.other]: !isCurrentUser,
            //         })}
            //       >
            //         {!isCurrentUser && <div className={styles.senderName}>{item.sender.username}</div>}
            //         <Paragraph className={styles.messageText}>{item.text}</Paragraph>
            //         <div className={styles.messageMeta}>{new Date(item.createdAt).toLocaleString()}</div>
            //       </div>
            //     </div>
            //   );
            // }}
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
