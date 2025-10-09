import { useEffect } from 'react';
import { useDispatch } from 'react-redux';

import { clearUser } from '@/store/userSlice';

export const useAuthEvents = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    const handleLogout = () => {
      dispatch(clearUser());
    };

    window.addEventListener('auth:logout', handleLogout);

    return () => {
      window.removeEventListener('auth:logout', handleLogout);
    };
  }, [dispatch]);
};
