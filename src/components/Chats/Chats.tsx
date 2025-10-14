import { MenuFoldOutlined, MenuUnfoldOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Avatar, Button, Divider, Input, List, Typography } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import clsx from 'clsx';
import Cookies from 'js-cookie';
import { FC, useRef, useState } from 'react';
import { useMediaQuery } from 'react-responsive';
import { generatePath, Link, Outlet } from 'react-router-dom';

import { useTruncateText } from '@/hooks/useTruncateText';
import { useUser } from '@/hooks/useUser';
import { useGetDialogsQuery } from '@/store/messagesApi';
import type { Dialog } from '@/types/messages';
import { AppRoutes } from '@/utils';

import styles from './Chats.module.scss';

const { Title, Text } = Typography;

const Chats: FC = () => {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [searchText, setSearchText] = useState('');
  const currentUser = useUser().username;
  const [isCollapsed, setCollapsed] = useState(true);
  const isMobile = useMediaQuery({ maxWidth: 600 });
  const truncateText = useTruncateText();
  const limit = 20;
  const page = 1;

  // Реф для контейнера виртуализации
  const listRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError } = useGetDialogsQuery({ limit, page }, { refetchOnMountOrArgChange: true });

  // Виртуализатор должен быть объявлен здесь, а не внутри renderItem
  const rowVirtualizer = useVirtualizer({
    count: data?.length || 0,
    getScrollElement: () => listRef.current,
    estimateSize: () => 80, // Примерная высота одного элемента
    overscan: 5,
  });

  if (isLoading) return <div>Loading...</div>;
  if (isError) return <div>Error loading dialogs</div>;
  if (!data) return <div>No dialogs found</div>;

  const dialogsArray = data;

  const toggleCollapse = () => setCollapsed((prev) => !prev);

  return (
    <div className={styles.wrapper}>
      {(!isMobile || !selectedId) && (
        <div className={styles.chats}>
          <div className={styles.headerRow}>
            <Title level={4} className={styles.title}>
              Chats
            </Title>
          </div>

          <div className={styles.search}>
            <Input
              placeholder="Search here..."
              prefix={<SearchOutlined />}
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <PlusOutlined className={styles.addIcon} />
          </div>

          <Divider />

          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <Text strong>Chat</Text>
              <Button
                type="text"
                icon={isCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={toggleCollapse}
                className={styles.collapseButton}
              />
            </div>
            {isCollapsed && (
              <div className={styles.sectionContent}>
                <div ref={listRef} className={styles.virtualContainer}>
                  <div
                    style={{
                      height: `${rowVirtualizer.getTotalSize()}px`,
                      width: '100%',
                      position: 'relative',
                    }}
                  >
                    {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                      const item = dialogsArray[virtualItem.index];
                      const companionId = item.sender.username !== currentUser ? item.sender.id : item.receiver.id;
                      const companionName =
                        item.sender.username !== currentUser ? item.sender.username : item.receiver.username;

                      return (
                        <div
                          key={virtualItem.key}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: `${virtualItem.size}px`,
                            transform: `translateY(${virtualItem.start}px)`,
                          }}
                        >
                          <Link
                            to={generatePath(AppRoutes.CHAT_DETAIL, { id: companionId })}
                            className={styles.chatLink}
                          >
                            <div
                              className={clsx(styles.chatItem, {
                                [styles.active]: selectedId === companionId,
                              })}
                              onClick={() => setSelectedId(companionId)}
                            >
                              <div className={styles.chatItemContent}>
                                <Avatar>{companionName[0]}</Avatar>
                                <div className={styles.chatInfo}>
                                  <div className={styles.chatName}>{companionName}</div>
                                  <div className={styles.lastMessage}>{truncateText(item.text, 15)}</div>
                                </div>
                              </div>
                            </div>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {(!isMobile || selectedId) && <Outlet />}
    </div>
  );
};

export default Chats;
