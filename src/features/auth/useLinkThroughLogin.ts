import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import type { SessionState } from './useSessionState';

/** Pages that are no link to keep: the login itself, and Home, where a login lands anyway. */
const notALink = new Set(['/', '/login']);

/**
 * A link opened while logged out is sent to the login screen. This keeps where it pointed, and opens it once
 * the owner has logged in. A page left by logging out is not kept: the next login may be someone else's.
 */
export function useLinkThroughLogin(status: SessionState['status']) {
  const pathname = usePathname();
  const router = useRouter();
  const linked = useRef<string | null>(null);
  const previousStatus = useRef(status);

  useEffect(() => {
    const before = previousStatus.current;
    previousStatus.current = status;
    if (status === 'signedIn') {
      const path = linked.current;
      linked.current = null;
      // Only after a login: a saved session opens the linked page by itself.
      if (before === 'signedOut' && path) router.push(path);
      return;
    }
    // The page just left by logging out.
    if (before === 'signedIn') return;
    if (!notALink.has(pathname)) linked.current = pathname;
  }, [status, pathname, router]);
}
