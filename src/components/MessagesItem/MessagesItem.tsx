import { useVirtualizer } from '@tanstack/react-virtual';
import { Avatar, Spin } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import clsx from 'clsx';
import dayjs from 'dayjs';
import calendar from 'dayjs/plugin/calendar';
import { FC, useEffect, useRef, useState } from 'react';

import { useInView } from '@/hooks/useInView';
import { Message } from '@/types';

import styles from './MessagesItem.module.scss';
dayjs.extend(calendar);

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
  const isRequestPending = useRef(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  const virtualizer = useVirtualizer({
    count: messages.length + (hasNextPage ? 1 : 0),
    getScrollElement: () => parentRef.current,
    estimateSize: () => 80,
    overscan: 20,
  });

  const loaderRef = useInView(() => {
    if (!parentRef.current || isRequestPending.current || isLoading || !hasNextPage || !initialLoadDone) return;

    prevScrollHeight.current = parentRef.current.scrollHeight;
    isRequestPending.current = true;
    onLoadMore();
  });

  useEffect(() => {
    if (!parentRef.current || !isRequestPending.current) return;

    if (!isLoading) {
      requestAnimationFrame(() => {
        if (parentRef.current) {
          const diff = parentRef.current.scrollHeight - prevScrollHeight.current;
          parentRef.current.scrollTop += diff;
        }
        isRequestPending.current = false;
      });
    }
  }, [isLoading]);

  useEffect(() => {
    if (messages.length > 0 && parentRef.current && !initialLoadDone) {
      setTimeout(() => {
        if (parentRef.current) {
          parentRef.current.scrollTop = parentRef.current.scrollHeight;
          setInitialLoadDone(true);
        }
      }, 100);
    }
  }, [messages.length, page, initialLoadDone]);

  useEffect(() => {
    setInitialLoadDone(false);
  }, [currentUser]);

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
          const isLoader = hasNextPage && virtualItem.index === 0;

          if (isLoader) {
            return (
              <div
                key="loader"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualItem.start}px)`,
                }}
                ref={loaderRef}
              >
                {isLoader && (
                  <div
                    style={{
                      height: 80,
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Spin spinning={isLoading} />
                  </div>
                )}
              </div>
            );
          }

          const messageIndex = hasNextPage ? virtualItem.index - 1 : virtualItem.index;
          const item = messages[messageIndex];
          if (!item) return null;

          const isCurrentUser = item.sender.username === currentUser;

          return (
            <div
              key={item.id}
              data-index={virtualItem.index}
              ref={(node) => {
                if (node) {
                  virtualizer.measureElement(node);
                }
              }}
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
                  <div className={styles.messageMeta}>
                    {dayjs(item.createdAt.toLocaleString()).calendar(null, {
                      sameDay: '[Today at] h:mm A',
                      nextDay: '[Tomorrow]',
                      nextWeek: 'dddd',
                      lastDay: '[Yesterday]',
                      lastWeek: '[Last] dddd',
                      sameElse: 'DD/MM/YYYY',
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
