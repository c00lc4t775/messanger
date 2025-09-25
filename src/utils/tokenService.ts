import Cookies from 'js-cookie';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export const TokenService = {
  getAccessToken: (): string | undefined => Cookies.get('access_token'),
  getRefreshToken: (): string | undefined => Cookies.get('refresh_token'),

  setTokens: ({ accessToken, refreshToken }: Tokens): void => {
    Cookies.set('access_token', accessToken);
    Cookies.set('refresh_token', refreshToken);
  },

  clearTokens: (): void => {
    Cookies.remove('access_token');
    Cookies.remove('refresh_token');
  },

  isTokenExpired: (token: string): boolean => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 < Date.now();
    } catch {
      return true;
    }
  },
};
