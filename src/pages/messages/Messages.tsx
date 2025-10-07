import { Layout } from 'antd';

import Chats from '@/components/Chats/Chats';
import SideBar from '@/components/SideBar/SideBar';

import styles from './Messages.module.scss';

export default function Messages() {
  return (
    <Layout className={styles.messagesLayout}>
      <SideBar />
    </Layout>
  );
}
