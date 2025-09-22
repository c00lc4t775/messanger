import { Button, Divider, Layout } from 'antd';
import { Content } from 'antd/es/layout/layout';
import Paragraph from 'antd/es/typography/Paragraph';
import Title from 'antd/es/typography/Title';
import { FC } from 'react';
import { useSelector } from 'react-redux';

import { MessengerAbout } from '@/components/MessengerAbout/MessengerAbout';

import { RootState } from '../../store';
import styles from './ContactDetail.module.scss';
interface ChatDetailProps {
  id: number | null;
}

const ContactDetail: FC<ChatDetailProps> = ({ id }) => {
  const contacts = useSelector((state: RootState) => state.contacts);
  const contact = contacts.find((c) => c.id === id);

  return (
    <Layout className={styles.detailLayout}>
      <Content>
        {id === null || !contact ? (
          <MessengerAbout />
        ) : (
          <div className={styles.contactInfo}>
            <div className={styles.header}>
              <div className={styles.avatar}>{contact.name[0]}</div>
              <div>
                <Title level={3} className={styles.noMarginBottom}>
                  {contact.name}
                </Title>
                <Paragraph className={styles.noMarginBottom}>{contact.number}</Paragraph>
              </div>
              <div className={styles.headerActions}>
                <Button shape="circle" icon={<span>💬</span>} />
                <Button shape="circle" icon={<span>⋯</span>} />
              </div>
            </div>
            <Divider />
            <div className={styles.overview}>
              <Title level={5}>Contact information</Title>
              <Paragraph>
                Mobile
                <br /> {contact.number}
              </Paragraph>
              <Paragraph>
                Email
                <br /> {contact.email || 'Not provided'}
              </Paragraph>
            </div>
          </div>
        )}
      </Content>
    </Layout>
  );
};

export default ContactDetail;
