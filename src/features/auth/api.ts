import { request } from '@/shared/api';

import { loginReply, meReply, okReply } from './schemas';

export const authApi = {
  logIn: (email: string, password: string) =>
    request('/auth/login', {
      schema: loginReply,
      body: { email, password },
      headers: { 'x-mk-client': 'mobile' },
    }),
  logOut: (token: string) => request('/auth/logout', { schema: okReply, body: {}, token }),
  me: (token: string) => request('/api/me', { schema: meReply, token }),
  switchStore: (token: string, storeId: string) =>
    request('/api/stores/switch', { schema: okReply, body: { storeId }, token }),
};
