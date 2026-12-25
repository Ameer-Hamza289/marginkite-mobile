import { request } from '@/shared/api';

import { inviteReply, joinedReply, loginReply, meReply, okReply } from './schemas';

export type NewAccount = { name: string; email: string; password: string };

export const authApi = {
  logIn: (email: string, password: string) =>
    request('/auth/login', {
      schema: loginReply,
      body: { email, password },
      headers: { 'x-mk-client': 'mobile' },
    }),
  logOut: (token: string) => request('/auth/logout', { schema: okReply, body: {}, token }),
  readInvite: (invite: string) =>
    request(`/auth/invite?token=${encodeURIComponent(invite)}`, { schema: inviteReply }),
  /** Makes an account that is in the store of the invite. It has to be logged in to afterwards. */
  signUp: (account: NewAccount, invite: string) =>
    request('/auth/signup', { schema: okReply, body: { ...account, invite } }),
  acceptInvite: (token: string, invite: string) =>
    request('/api/invites/accept', { schema: joinedReply, body: { token: invite }, token }),
  me: (token: string) => request('/api/me', { schema: meReply, token }),
  switchStore: (token: string, storeId: string) =>
    request('/api/stores/switch', { schema: okReply, body: { storeId }, token }),
};
