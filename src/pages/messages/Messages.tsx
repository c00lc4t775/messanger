import { Layout } from 'antd';
import Paragraph from 'antd/es/typography/Paragraph';
import Title from 'antd/es/typography/Title';
import { useSelector } from 'react-redux';

import Chats from '@/components/Chats/Chats';
import NetworkStatusListener from '@/components/NetworkStatusListener/NetworkStatusListner';
// import NetworkStatusListener from '@/components/NetworkStatusListener/NetworkStatusListener';
import SideBar from '@/components/SideBar/SideBar';
import { RootState } from '@/store';

import styles from './Messages.module.scss';

export default function Messages() {
  const isOnline = useSelector((state: RootState) => state.network.isOnline);
  console.log(isOnline);
  if (!isOnline) {
    return (
      <div className={styles.emptyState}>
        <Title className={styles.tittle} level={2}>
          No internet connection
        </Title>
        <Paragraph>:(</Paragraph>
      </div>
    );
  }

  return (
    <Layout className={styles.messagesLayout}>
      <NetworkStatusListener />

      <SideBar />
    </Layout>
  );
}
