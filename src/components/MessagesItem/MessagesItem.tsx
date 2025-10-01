import { useVirtualizer } from '@tanstack/react-virtual';
import { Avatar } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import clsx from 'clsx';
import { FC, useCallback, useEffect, useRef } from 'react';

import { Message } from '@/types';

import styles from './MessagesItem.module.scss';

interface MessagesListProps {
  messages: Message[];
  onLoadMore: () => void;
  isLoading: boolean;
  hasNextPage: boolean;
  currentUser: string;
  page: number;
}

export const MessagesList: FC<MessagesListProps> = ({
  messages,
  onLoadMore,
  isLoading,
  hasNextPage,
  currentUser,
  page,
}) => {
  const parentRef = useRef<HTMLDivElement>(null);
  const prevScrollHeight = useRef(0);
  const prevScrollTop = useRef(0);
  const isRequestPending = useRef(false);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 80,
    overscan: 5,
  });

  const handleScroll = useCallback(() => {
    if (!parentRef.current || isRequestPending.current || !hasNextPage) return;

    if (parentRef.current.scrollTop <= 50) {
      prevScrollHeight.current = parentRef.current.scrollHeight;
      prevScrollTop.current = parentRef.current.scrollTop;
      isRequestPending.current = true;
      onLoadMore();
    }
  }, [hasNextPage]);

  useEffect(() => {
    const container = parentRef.current;
    if (!container) return;

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // восстановление позиции
  useEffect(() => {
    if (!parentRef.current || !isRequestPending.current) return;

    if (!isLoading) {
      const diff = parentRef.current.scrollHeight - prevScrollHeight.current;
      parentRef.current.scrollTop = prevScrollTop.current + diff;
      isRequestPending.current = false;
    }
  }, [messages, isLoading]);

  // скролл вниз при первом рендере (первое сообщение)
  useEffect(() => {
    if (messages.length > 0 && parentRef.current && page === 1) {
      setTimeout(() => {
        parentRef.current!.scrollTop = parentRef.current!.scrollHeight;
      }, 0);
    }
  }, [messages.length, page]);

  return (
    <div ref={parentRef} className={styles.virtualList} style={{ height: '100%', width: '100%', overflow: 'auto' }}>
      <div
        style={{
          height: virtualizer.getTotalSize(),
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualItem) => {
          const item = messages[virtualItem.index];
          if (!item) return null;

          const isCurrentUser = item.sender.username === currentUser;

          return (
            <div
              key={item.id}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              <div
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
            </div>
          );
        })}
      </div>
    </div>
  );
};
