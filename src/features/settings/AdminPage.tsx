import type { ReactNode } from 'react';

import { mayManageStore } from '@/features/auth';
import { type Page, StoreFrame, StoreScroll } from '@/features/business';
import { EmptyState } from '@/shared/ui';

import { readStoreSettings, type StoreSettings } from './api';

type Props = { title: string; children: (page: Page<StoreSettings>) => ReactNode };

/** A page of the settings that only an owner or admin can use. It scrolls by itself, in a `StoreScroll`. */
export function AdminPage({ title, children }: Props) {
  return (
    <StoreFrame title={title} parent="/settings" read={readStoreSettings}>
      {(page) =>
        mayManageStore(page.store.role) ? (
          children(page)
        ) : (
          <StoreScroll page={page}>
            <EmptyState
              title="Not open to your role"
              message={`Ask the owner of ${page.store.name} if you need this.`}
            />
          </StoreScroll>
        )
      }
    </StoreFrame>
  );
}
