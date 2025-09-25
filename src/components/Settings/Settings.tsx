import Logout from '@assets/Icon trailing.svg?react';
import { Button, Divider } from 'antd';
import { Tabs } from 'antd';
import { TabsProps } from 'antd';
import { Content } from 'antd/es/layout/layout';
import Title from 'antd/es/typography/Title';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { AccountTab, GeneralTab } from '@/components/Tabs';
import { useUser } from '@/hooks/useUser';
import { clearUser } from '@/store/userSlice';
import { TokenService } from '@/utils/tokenService';

import styles from './Settings.module.scss';

const items: TabsProps['items'] = [
  {
    key: '1',
    label: 'General',
    children: <GeneralTab />,
  },
  {
    key: '2',
    label: 'Account',
    children: <AccountTab />,
  },
];

const Settings = () => {
  const user = useUser();
  const currentUser = user?.username || '';
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    // Clear tokens from storage
    TokenService.clearTokens();
    // Clear user from Redux store
    dispatch(clearUser());
    // Redirect to login page
    navigate('/login');
  };
  return (
    <div className={styles.detailLayout}>
      <Content>
        <div className={styles.contactInfo}>
          <div className={styles.header}>
            <div className={styles.avatar}>{currentUser[0]}</div>
            <div>
              <Title level={3} className={styles.noMarginBottom}>
                {currentUser}
              </Title>
            </div>
            <div className={styles.headerActions}>
              <Button
                onClick={handleLogout}
                shape="circle"
                icon={
                  <span>
                    <Logout />
                  </span>
                }
              />
              <Button shape="circle" icon={<span>⋯</span>} />
            </div>
          </div>
          <Divider />
          <Tabs items={items} className={styles.tabs} />
        </div>
      </Content>
    </div>
  );
};

export default Settings;
