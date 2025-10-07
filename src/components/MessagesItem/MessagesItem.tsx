// MessagesList.tsx
import { Avatar, Spin, Typography } from 'antd';
import clsx from 'clsx';
import React, { FC, memo, useCallback, useEffect, useRef } from 'react';
import { VList, VListHandle } from 'virtua';

import { Message } from '@/types';

import styles from './MessagesItem.module.scss';

const { Paragraph } = Typography;

interface MessagesListProps {
  messages: Message[];
  onLoadMore: () => void;
  isLoading: boolean;
  hasNextPage: boolean;
  currentUser: string;
}

export const MessagesList: FC<MessagesListProps> = memo(
  ({ messages, onLoadMore, isLoading, hasNextPage, currentUser }) => {
    const vlistRef = useRef<VListHandle>(null);
    const shouldStickToBottom = useRef(true);
    const isPrepend = useRef(false);

    useEffect(() => {
      if (!vlistRef.current || !shouldStickToBottom.current) return;

      vlistRef.current.scrollToIndex(messages.length - 1, { align: 'end' });
    }, [messages.length]);

    const handleScroll = useCallback(
      (offset: number) => {
        if (!vlistRef.current) return;

        const scrollSize = vlistRef.current.scrollSize;
        const viewportSize = vlistRef.current.viewportSize;

        shouldStickToBottom.current = offset - scrollSize + viewportSize >= -1.5;

        if (offset < 100 && hasNextPage && !isLoading) {
          isPrepend.current = true;
          onLoadMore();
        }
      },
      [hasNextPage, isLoading, onLoadMore],
    );

    const renderMessage = useCallback(
      (index: number) => {
        const msg = messages[index];
        const isCurrentUser = msg.sender.username === currentUser;

        return (
          <div
            key={msg.id}
            className={clsx(styles.messageRow, {
              [styles.right]: isCurrentUser,
              [styles.left]: !isCurrentUser,
            })}
          >
            {!isCurrentUser && <Avatar>{msg.sender.username[0]}</Avatar>}
            <div
              className={clsx(styles.messageBubble, {
                [styles.you]: isCurrentUser,
                [styles.other]: !isCurrentUser,
              })}
            >
              {!isCurrentUser && <div className={styles.senderName}>{msg.sender.username}</div>}
              <Paragraph className={styles.messageText}>{msg.text}</Paragraph>
              <div className={styles.messageMeta}>{new Date(msg.createdAt).toLocaleString()}</div>
            </div>
          </div>
        );
      },
      [messages, currentUser],
    );

    return (
      <div style={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column' }}>
        <VList
          ref={vlistRef}
          count={messages.length}
          reverse
          shift={isPrepend.current}
          onScroll={handleScroll}
          overscan={5}
          style={{ flex: 1 }}
        >
          {renderMessage}
        </VList>

        {isLoading && hasNextPage && (
          <div style={{ textAlign: 'center', padding: 8 }}>
            <Spin size="small" />
          </div>
        )}
      </div>
    );
  },
);
