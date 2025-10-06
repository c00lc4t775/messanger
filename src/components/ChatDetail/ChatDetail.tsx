// import ActionButton from '@assets/_Action button.svg?react';
// import { skipToken } from '@reduxjs/toolkit/query';
// import { FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
// import { useVirtualizer } from '@tanstack/react-virtual';
// import { Avatar, Button, Divider, Input, message, Space, Spin } from 'antd';
// import Paragraph from 'antd/es/typography/Paragraph';
// import clsx from 'clsx';
// import { FC, useEffect, useRef, useState } from 'react';
// import { useParams } from 'react-router-dom';

// import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';
// import { useUser } from '@/hooks/useUser';
// import { useGetConversationRestQuery, useSendMessageMutation } from '@/store/messagesApi';

// import styles from './ChatDetail.module.scss';

// const ChatDetail: FC = () => {
//   const { id } = useParams<{ id: string }>();
//   const userId = id ? Number(id) : null;
//   const user = useUser();
//   const currentUser = user?.username;

//   const [page, setPage] = useState(1);
//   const [inputValue, setInputValue] = useState('');

//   const {
//     data: conversationData,
//     isLoading,
//     isError,
//     error,
//   } = useGetConversationRestQuery(userId ? { userId, page } : skipToken);

//   const [sendMessage] = useSendMessageMutation();

//   const handleSend = async () => {
//     if (!inputValue.trim() || !userId) return;

//     try {
//       await sendMessage({ text: inputValue, receiverId: userId }).unwrap();
//       setInputValue('');
//     } catch {
//       const errorMessage = 'error';
//       console.error('', errorMessage);
//       message.error(`${errorMessage}`);
//     }
//   };

//   const { status, data, error, isFetching, isFetchingNextPage, fetchNextPage, hasNextPage } = useInfiniteQuery({
//     queryKey: ['messages'],
//     queryFn: (ctx) => conversationData?.messages(10, ctx.pageParam),
//     getNextPageParam: (lastGroup) => lastGroup.nextOffset,
//     initialPageParam: 0,
//   });
//   const allRows = data ? data.pages.flatMap((d) => d.rows) : [];
//   const parentRef = React.useRef<HTMLDivElement>(null);

//   const rowVirtualizer = useVirtualizer({
//     count: hasNextPage ? allRows.length + 1 : allRows.length,
//     getScrollElement: () => parentRef.current,
//     estimateSize: () => 100,
//     overscan: 5,
//   });
//   useEffect(() => {
//     const [lastItem] = [...rowVirtualizer.getVirtualItems()].reverse();

//     if (!lastItem) {
//       return;
//     }

//     if (lastItem.index >= allRows.length - 1 && hasNextPage && !isFetchingNextPage) {
//       fetchNextPage();
//     }
//   }, [hasNextPage, fetchNextPage, allRows.length, isFetchingNextPage, rowVirtualizer.getVirtualItems()]);

//   // useEffect(() => {
//   //   if (conversationData?.messages && parentRef.current) {
//   //     if (shouldScrollToIndex.current) {
//   //       virtualizer.scrollToIndex(conversationData.messages.length - 1);
//   //       shouldScrollToIndex.current = false;
//   //     }
//   //   }
//   // }, [conversationData?.messages]);

//   if (!id) return <MessengerAbout />;
//   if (userId === null || isNaN(userId)) return <div>unavailable ID</div>;
//   if (isLoading && page === 1) return <Spin size="large" />;
//   if (isError) {
//     const errorMessage =
//       (error as FetchBaseQueryError)?.data &&
//       typeof (error as FetchBaseQueryError).data === 'object' &&
//       'message' in (error as FetchBaseQueryError).data!
//         ? ((error as FetchBaseQueryError).data as { message: string }).message
//         : 'error';
//     return <div>{errorMessage}</div>;
//   }
//   if (!conversationData?.messages) return <div>loading </div>;

//   return (
//     <div className={styles.chatLayout}>
//       <div className={styles.chatWrapper}>
//         <Divider className={styles.divider} />

//         <div className={styles.messagesLayout} ref={parentRef} style={{ overflowY: 'auto', height: '100%' }}>
//           {isLoading && (
//             <div
//               style={{
//                 position: 'absolute',
//                 top: '10px',
//                 left: '50%',
//                 transform: 'translateX(-50%)',
//                 zIndex: 1000,
//                 background: 'rgba(255, 255, 255, 0.9)',
//                 padding: '8px 16px',
//                 borderRadius: '4px',
//                 boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
//               }}
//             >
//               <Spin size="small" />
//               <span style={{ marginLeft: '8px' }}>Loading messages...</span>
//             </div>
//           )}

//           <div
//             style={{
//               height: `${rowVirtualizer.getTotalSize()}px`,
//               position: 'relative',
//               width: '100%',
//             }}
//           >
//             {rowVirtualizer.getVirtualItems().map((virtualRow) => {
//               const item = reversedMessages[virtualRow.index];
//               if (!item) return null;

//               const isCurrentUser = item.sender.username === currentUser;

//               return (
//                 <div
//                   key={item.id}
//                   ref={rowVirtualizer.measureElement}
//                   style={{
//                     position: 'absolute',
//                     top: 0,
//                     left: 0,
//                     width: '100%',
//                     transform: `translateY(${virtualRow.start}px)`,
//                   }}
//                 >
//                   <div
//                     className={clsx(styles.messageRow, {
//                       [styles.right]: isCurrentUser,
//                       [styles.left]: !isCurrentUser,
//                     })}
//                   >
//                     {!isCurrentUser && <Avatar>{item.sender.username[0]}</Avatar>}
//                     <div
//                       className={clsx(styles.messageBubble, {
//                         [styles.you]: isCurrentUser,
//                         [styles.other]: !isCurrentUser,
//                       })}
//                     >
//                       {!isCurrentUser && <div className={styles.senderName}>{item.sender.username}</div>}
//                       <Paragraph className={styles.messageText}>{item.text}</Paragraph>
//                       <div className={styles.messageMeta}>{new Date(item.createdAt).toLocaleString()}</div>
//                     </div>
//                   </div>
//                 </div>
//               );
//             })}
//           </div>
//         </div>
//       </div>

//       <Space.Compact className={styles.inputBlock}>
//         <Input
//           value={inputValue}
//           onChange={(e) => setInputValue(e.target.value)}
//           placeholder="Type here..."
//           onPressEnter={handleSend}
//         />
//         <Button type="primary" onClick={handleSend} icon={<ActionButton />} />
//       </Space.Compact>
//     </div>
//   );
// };

// export default ChatDetail;

import { useInfiniteQuery } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import React, { useState } from 'react';
import { useParams } from 'react-router-dom';

import { useUser } from '@/hooks/useUser';
import { useGetConversationRestQuery } from '@/store/messagesApi';

async function fetchServerPage(
  limit: number,
  offset: number = 0,
): Promise<{ rows: Array<string>; nextOffset: number }> {
  const rows = new Array(limit).fill(0).map((_, i) => `Async loaded row #${i + offset * limit}`);

  await new Promise((r) => setTimeout(r, 500));

  return { rows, nextOffset: offset + 1 };
}

export default function ChatDetail() {
  // const { status, data, error, isFetching, isFetchingNextPage, fetchNextPage, hasNextPage } = useInfiniteQuery({
  //   queryKey: ['projects'],
  //   queryFn: (ctx) => fetchServerPage(10, ctx.pageParam),
  //   getNextPageParam: (lastGroup) => lastGroup.nextOffset,
  //   initialPageParam: 0,
  // });
  const { id } = useParams<{ id: string }>();
  const userId = id ? Number(id) : null;
  const user = useUser();
  const currentUser = user?.username;

  const [page, setPage] = useState(1);
  const [inputValue, setInputValue] = useState('');

  const {
    data: conversationData,
    isLoading,
    isError,
    error,
    isFetching,
  } = useGetConversationQuery(userId ? { userId, page } : skipToken, {
    refetchOnFocus: false,
    refetchOnReconnect: false,
    refetchOnMountOrArgChange: false,
  });

  const allRows = conversationData ? conversationData.messages : [];

  const parentRef = React.useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: page ? allRows.length + 1 : allRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 100,
    overscan: 5,
  });

  React.useEffect(() => {
    const [lastItem] = [...rowVirtualizer.getVirtualItems()].reverse();

    if (!lastItem) {
      return;
    }

    if (lastItem.index >= allRows.length - 1 && allRows.length <= conversationData?.pagination.totalPages) {
      setPage(page + 1);
    }
  }, [setPage, allRows.length, conversationData, rowVirtualizer.getVirtualItems()]);

  return (
    <div>
      {isLoading && <p>Loading...</p>}
      {isError && <span>Error: {isError}</span>}

      {conversationData && (
        <div
          ref={parentRef}
          className="List"
          style={{
            height: `500px`,
            width: `100%`,
            overflow: 'auto',
          }}
        >
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const isLoaderRow = virtualRow.index > allRows.length - 1;
              const message = allRows[virtualRow.index];
              return (
                <div
                  key={virtualRow.index}
                  className={virtualRow.index % 2 ? 'ListItemOdd' : 'ListItemEven'}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {isLoaderRow ? (
                    page ? (
                      'Loading more...'
                    ) : (
                      'Nothing more to load'
                    )
                  ) : (
                    // Render individual message content
                    <div>
                      {message && (
                        <>
                          <div>
                            <strong>{message.sender.username}</strong>
                          </div>
                          <div>{message.text}</div>
                          <div>
                            <small>{message.createdAt}</small>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div>{isLoading && 'Background Updating...'}</div>
      <br />
      <br />
      {process.env.NODE_ENV === 'development' ? (
        <p>
          <strong>Notice:</strong> You are currently running React in development mode. Rendering performance will be
          slightly degraded until this application is built for production.
        </p>
      ) : null}
    </div>
  );
}
