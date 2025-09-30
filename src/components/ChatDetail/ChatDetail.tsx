import ActionButton from '@assets/_Action button.svg?react';
import { skipToken } from '@reduxjs/toolkit/query';
import { FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { Avatar, Button, Divider, Input, message, Space, Spin } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import clsx from 'clsx';
import { FC, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AutoSizer, CellMeasurer, CellMeasurerCache, List as VirtualizedList, ListRowProps } from 'react-virtualized';

import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';
import { useUser } from '@/hooks/useUser';
import { useGetConversationRestQuery, useSendMessageMutation } from '@/store/messagesApi';

import styles from './ChatDetail.module.scss';

const ChatDetail: FC = () => {
  const { id } = useParams<{ id: string }>();
  const userId = id ? Number(id) : null;
  const user = useUser();
  const currentUser = user?.username;

  const [page, setPage] = useState(1);
  const [inputValue, setInputValue] = useState('');
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const [lastMessageCount, setLastMessageCount] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [scrollToIndex, setScrollToIndex] = useState<number | undefined>(undefined);

  // CellMeasurerCache для динамического расчета высоты
  const cache = useRef(
    new CellMeasurerCache({
      fixedWidth: true,
      defaultHeight: 60,
    }),
  );

  const listRef = useRef<VirtualizedList>(null);

  const {
    data: conversationData,
    isLoading,
    isError,
    error,
  } = useGetConversationRestQuery(userId ? { userId, page } : skipToken);

  const [sendMessage] = useSendMessageMutation();

  const handleSend = async () => {
    if (!inputValue.trim() || !userId) return;

    try {
      await sendMessage({ text: inputValue, receiverId: userId }).unwrap();
      setInputValue('');
      setShouldScrollToBottom(true);
    } catch {
      const errorMessage = 'error';
      console.error('', errorMessage);
      message.error(`${errorMessage}`);
    }
  };

  const handleEndReached = async () => {
    if (!conversationData || isLoadingMore) {
      return;
    }

    if (page < conversationData.pagination.totalPages) {
      // Сохраняем индекс последнего видимого сообщения перед загрузкой
      const currentLastIndex = conversationData.messages.length - 1;
      setScrollToIndex(currentLastIndex);
      setIsLoadingMore(true);
      setPage((prev) => prev + 1);
    }
  };

  // Функция для рендера строки в react-virtualized
  const rowRenderer = ({ index, key, parent, style }: ListRowProps) => {
    // Разворачиваем массив сообщений для правильного порядка (старые -> новые)
    const reversedMessages = [...(conversationData?.messages || [])].reverse();
    const item = reversedMessages[index];

    if (!item) return null;

    const isCurrentUser = item.sender.username === currentUser;

    return (
      <CellMeasurer key={key} cache={cache.current} parent={parent} columnIndex={0} rowIndex={index}>
        <div style={style}>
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
      </CellMeasurer>
    );
  };

  // Обработчик скролла для подгрузки новых сообщений
  const onScroll = ({
    scrollTop,
    scrollHeight,
    clientHeight,
  }: {
    scrollTop: number;
    scrollHeight: number;
    clientHeight: number;
  }) => {
    // Проверяем, находится ли пользователь в нижней части чата
    const isNearBottom = scrollTop + clientHeight >= scrollHeight - 100;
    setShouldScrollToBottom(isNearBottom);

    // Если скроллим к началу списка (вверх), подгружаем новые страницы
    if (scrollTop <= 50 && !isLoadingMore) {
      handleEndReached();
    }
  };

  // Эффект для автоскролла к концу при загрузке и новых сообщениях
  useEffect(() => {
    if (conversationData?.messages && listRef.current) {
      const currentMessageCount = conversationData.messages.length;

      // Если загружали дополнительные страницы - сохраняем позицию
      if (isLoadingMore && page > 1 && scrollToIndex !== undefined) {
        setIsLoadingMore(false);
        // Восстанавливаем позицию на соответствующий индекс + оффсет новых сообщений
        setTimeout(() => {
          const newMessagesCount = currentMessageCount - lastMessageCount;
          const targetIndex = scrollToIndex + newMessagesCount;
          listRef.current?.scrollToRow(targetIndex);
          setScrollToIndex(undefined);
        }, 100);
      }
      // Автоскролл при первой загрузке или если пользователь находится внизу
      else if (page === 1 || (shouldScrollToBottom && currentMessageCount > lastMessageCount)) {
        setTimeout(() => {
          const lastIndex = conversationData.messages.length - 1;
          listRef.current?.scrollToRow(lastIndex);
        }, 100);
      }

      setLastMessageCount(currentMessageCount);
    }
  }, [conversationData?.messages, page, shouldScrollToBottom, lastMessageCount, isLoadingMore, scrollToIndex]);

  if (!id) return <MessengerAbout />;
  if (userId === null || isNaN(userId)) return <div>unavailable ID</div>;
  if (isLoading && page === 1) return <Spin size="large" />;
  if (isError) {
    const errorMessage =
      (error as FetchBaseQueryError)?.data &&
      typeof (error as FetchBaseQueryError).data === 'object' &&
      'message' in (error as FetchBaseQueryError).data!
        ? ((error as FetchBaseQueryError).data as { message: string }).message
        : 'error';
    return <div>{errorMessage}</div>;
  }
  if (!conversationData?.messages) return <div>loading </div>;

  console.log({ conversationData });

  return (
    <div className={styles.chatLayout}>
      <div className={styles.chatWrapper}>
        <Divider className={styles.divider} />

        <div className={styles.messagesLayout}>
          {isLoadingMore && (
            <div
              style={{
                position: 'absolute',
                top: '10px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 1000,
                background: 'rgba(255, 255, 255, 0.9)',
                padding: '8px 16px',
                borderRadius: '4px',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
              }}
            >
              <Spin size="small" />
              <span style={{ marginLeft: '8px' }}>Loading messages...</span>
            </div>
          )}
          <AutoSizer>
            {({ height, width }) => (
              <VirtualizedList
                ref={listRef}
                height={height}
                width={width}
                rowCount={conversationData.messages.length}
                rowHeight={cache.current.rowHeight}
                rowRenderer={rowRenderer}
                deferredMeasurementCache={cache.current}
                onScroll={onScroll}
                scrollToAlignment="end"
                overscanRowCount={5}
              />
            )}
          </AutoSizer>
        </div>
      </div>

      <Space.Compact className={styles.inputBlock}>
        <Input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Type here..."
          onPressEnter={handleSend}
        />
        <Button type="primary" onClick={handleSend} icon={<ActionButton />} />
      </Space.Compact>
    </div>
  );
};

export default ChatDetail;
