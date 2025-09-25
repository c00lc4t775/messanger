import { ReactNode } from 'react';

import { useAuthEvents } from '@/hooks/useAuthEvents';

interface AuthWrapperProps {
  children: ReactNode;
}

/**
 * Component that handles auth-related events globally
 * Must be wrapped inside Redux Provider
 */
export const AuthWrapper = ({ children }: AuthWrapperProps) => {
  useAuthEvents();
  return <>{children}</>;
};
