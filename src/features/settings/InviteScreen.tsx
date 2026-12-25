import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Share } from 'react-native';

import { useSameStore, useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { Button, Card, ChoiceList, ErrorText, Text, useLeaveGuard } from '@/shared/ui';

import { AdminPage } from './AdminPage';
import { createInvite, type Role, STORE_SETTINGS, type StoreSettings } from './api';
import { roleChoices, roleMeans, roleNames } from './words';

type Made = { link: string; role: Role };

const leaving = {
  discard: {
    title: 'Leave without sharing the link?',
    text: 'It is not shown again. You can cancel it in the settings and make a new one.',
    yes: 'Leave',
    no: 'Stay',
  },
  leaveIt: {
    title: 'Leave while the link is being made?',
    text: 'You would not see it. You can cancel it in the settings and make a new one.',
    yes: 'Leave',
    no: 'Stay',
  },
};

function useInvite(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const sameStore = useSameStore(storeId);
  return useOneAtATime(async (role: Role): Promise<Made> => {
    await sameStore();
    try {
      const { link } = await createInvite(token, role);
      return { link, role };
    } finally {
      void queryClient.invalidateQueries({ queryKey: [STORE_SETTINGS, storeId] });
    }
  });
}

type LinkProps = Made & { storeName: string; onShared: () => void };

function InviteLink({ link, role, storeName, onShared }: LinkProps) {
  const sharing = useOneAtATime(async () => {
    const { action } = await Share.share({ message: `Join ${storeName} on MarginKite: ${link}` });
    if (action !== Share.dismissedAction) onShared();
  });
  return (
    <Card title="Send this link" icon="link-outline">
      <Text selectable>{link}</Text>
      <Text size="label" color="textMuted">
        {`For ${roleNames[role].toLowerCase()}. It works once, within 7 days, and is not shown again. Whoever opens it can join, so send it only to that person.`}
      </Text>
      <Button
        label="Share link"
        icon="share-outline"
        loading={sharing.isPending}
        onPress={() => sharing.run(undefined)}
      />
      <ErrorText message={sharing.error ? 'Could not open sharing. Try again.' : undefined} />
    </Card>
  );
}

function InviteForm({ store, isOutdated }: Page<StoreSettings>) {
  const [role, setRole] = useState<Role>();
  const inviting = useInvite(store.id);
  const [isShared, setShared] = useState(false);
  const { data, isPending, isBusy } = inviting;
  useLeaveGuard({ filledIn: Boolean(data) && !isShared, busy: isPending, isBusy }, leaving);
  if (data) {
    return <InviteLink {...data} storeName={store.name} onShared={() => setShared(true)} />;
  }

  return (
    <>
      <Card title="What may they do?" icon="shield-checkmark-outline">
        <ChoiceList
          choices={roleChoices}
          chosen={role}
          onChoose={(next) => {
            if (!inviting.isPending) setRole(next);
          }}
        />
        {role ? <Text color="textMuted">{roleMeans[role]}</Text> : null}
      </Card>
      <ErrorText
        message={savingProblem(
          inviting.error,
          'If it is in the list of invites, cancel it there and make a new one.',
        )}
      />
      <Button
        label="Create link"
        loading={inviting.isPending}
        disabled={!role || isOutdated}
        onPress={() => role && inviting.run(role)}
      />
    </>
  );
}

export function InviteScreen() {
  return <AdminPage title="Invite someone">{(page) => <InviteForm {...page} />}</AdminPage>;
}
