import { useEffect } from 'react';
import { useDispatch } from 'react-redux';

import { clearUser } from '@/store/userSlice';

/**
 * Hook to handle auth-related custom events
 * This helps avoid circular dependencies between axios interceptors and Redux store
 */
export const useAuthEvents = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    const handleLogout = () => {
      dispatch(clearUser());
    };

    // Listen for logout events from axios interceptors
    window.addEventListener('auth:logout', handleLogout);

    return () => {
      window.removeEventListener('auth:logout', handleLogout);
    };
  }, [dispatch]);
};
