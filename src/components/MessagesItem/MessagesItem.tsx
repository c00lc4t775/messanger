import { Avatar, Spin, Typography } from 'antd';
import clsx from 'clsx';
import React, { FC, memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
// 1. Импортируем компонент
import RenderIfVisible from 'react-render-if-visible';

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
    const containerRef = useRef<HTMLDivElement>(null);
    const loadTriggerRef = useRef<HTMLDivElement>(null);
    const isInitialLoad = useRef(true);
    const scrollData = useRef({
      prevScrollHeight: 0,
      prevMessagesLength: 0,
      lastScrollTop: 0,
      isLoadingMore: false,
    });

    // Все useEffects, связанные с логикой подгрузки и скролла, остаются без изменений
    /** Обработчик подгрузки старых сообщений */
    const handleIntersection = useCallback(
      (entries: IntersectionObserverEntry[]) => {
        const [entry] = entries;
        const container = containerRef.current;
        const s = scrollData.current;

        if (
          entry.isIntersecting &&
          container &&
          hasNextPage &&
          !isLoading &&
          !s.isLoadingMore &&
          container.scrollTop <= 50
        ) {
          s.isLoadingMore = true;
          s.prevScrollHeight = container.scrollHeight;
          s.lastScrollTop = container.scrollTop;
          onLoadMore();
        }
      },
      [hasNextPage, isLoading, onLoadMore],
    );

    useEffect(() => {
      const observer = new IntersectionObserver(handleIntersection, {
        root: containerRef.current,
        rootMargin: '30px 0px',
        threshold: 0.1,
      });

      const trigger = loadTriggerRef.current;
      if (trigger) {
        observer.observe(trigger);
      }

      return () => observer.disconnect();
    }, [handleIntersection]);

    /** Сбрасываем флаг загрузки */
    // useEffect(() => {
    //   if (!isLoading) scrollData.current.isLoadingMore = false;
    // }, [isLoading]);

    // useLayoutEffect(() => {
    //   const container = containerRef.current;
    //   if (container && isInitialLoad.current && messages.length > 0) {
    //     container.scrollTop = container.scrollHeight;
    //     isInitialLoad.current = false;
    //   }
    // }, [messages.length]);

    // useLayoutEffect(() => {
    //   const container = containerRef.current;
    //   const s = scrollData.current;
    //   if (!container) return;

    //   if (s.prevScrollHeight && s.prevMessagesLength) {
    //     const diff = container.scrollHeight - s.prevScrollHeight;
    //     if (diff > 0) {
    //       container.scrollTop = s.lastScrollTop + diff;
    //     }
    //     Object.assign(s, { prevScrollHeight: 0, lastScrollTop: 0 });
    //   }

    //   s.prevMessagesLength = messages.length;
    // }, [messages.length]);

    useEffect(() => {
      const container = containerRef.current;
      const s = scrollData.current;
      if (!container || isInitialLoad.current) return;

      const isAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;

      const newMessagesCount = messages.length - s.prevMessagesLength;
      if (isAtBottom && newMessagesCount === 1) {
        requestAnimationFrame(() => {
          container.scrollTop = container.scrollHeight;
        });
      }
    }, [messages.length]);

    const renderMessage = useCallback(
      (item: Message) => {
        const isCurrentUser = item.sender.username === currentUser;
        return (
          <div
            key={item.id}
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
      },
      [currentUser],
    );

    return (
      <div ref={containerRef} className={styles.messagesContainer}>
        {hasNextPage && (
          <div ref={loadTriggerRef} className={styles.loadTrigger}>
            {isLoading && <Spin size="small" />}
          </div>
        )}
        {/* 2. Заменяем VList на обычный div и используем RenderIfVisible для каждого сообщения */}
        <div className={styles.messagesList}>
          {messages.map((message) => (
            <RenderIfVisible
              key={message.id}
              // 3. Указываем корневой элемент для скролла
              root={containerRef.current}
              // 4. Примерная высота одного элемента (сообщения)
              defaultHeight={100}
              // 5. Запас для начала рендера (в пикселях)
              visibleOffset={20}
              // 6. Сохранять элемент в DOM после первого рендера
              stayRendered={false}
            >
              {renderMessage(message)}
            </RenderIfVisible>
          ))}
        </div>
      </div>
    );
  },
);
