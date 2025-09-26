import Logo from '@assets/Logo.svg?react';
import Paragraph from 'antd/es/typography/Paragraph';
import Title from 'antd/es/typography/Title';

import styles from './MessengerAbout.module.scss';
export const MessengerAbout = () => {
  return (
    <div className={styles.emptyState}>
      <Logo className={styles.logo} />
      <Title className={styles.tittle} level={2}>
        Messenger
      </Title>
      <Paragraph>Your personal messages are end-to-end encrypted.</Paragraph>
    </div>
  );
};
