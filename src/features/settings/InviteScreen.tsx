import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Share } from 'react-native';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { Button, Card, ChoiceList, ErrorText, Text } from '@/shared/ui';

import { AdminPage } from './AdminPage';
import { createInvite, type Role, STORE_SETTINGS, type StoreSettings } from './api';
import { roleChoices, roleMeans, roleNames } from './words';

type Made = { link: string; role: Role };

function useInvite(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  return useOneAtATime(async (role: Role): Promise<Made> => {
    try {
      const { link } = await createInvite(token, role);
      return { link, role };
    } finally {
      void queryClient.invalidateQueries({ queryKey: [STORE_SETTINGS, storeId] });
    }
  });
}

function InviteLink({ link, role, storeName }: Made & { storeName: string }) {
  const sharing = useOneAtATime(() =>
    Share.share({ message: `Join ${storeName} on MarginKite: ${link}` }),
  );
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
  if (inviting.data) return <InviteLink {...inviting.data} storeName={store.name} />;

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
