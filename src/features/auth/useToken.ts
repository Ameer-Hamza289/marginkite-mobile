import { useSession } from './SessionProvider';

/** The session's token, or an empty string when signed out. */
export function useToken(): string {
  const { state } = useSession();
  return state.status === 'signedIn' ? state.token : '';
}
