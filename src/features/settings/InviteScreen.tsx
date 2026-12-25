import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import { useSameStore, useToken } from '@/features/auth';
import { type Page, savingProblem, StoreScroll } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { BottomBar, Button, Card, ChoiceList, ErrorText, Text, useLeaveGuard } from '@/shared/ui';

import { AdminPage } from './AdminPage';
import { createInvite, type Role, STORE_SETTINGS, type StoreSettings } from './api';
import { roleChoices, roleMeans, roleNames } from './words';

type Made = { link: string; role: Role };

const leaving = {
  discard: {
    title: 'Did you send the link?',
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

type LinkProps = Made & { page: Page<StoreSettings>; onDone: () => void };

function InviteLink({ link, role, page, onDone }: LinkProps) {
  // Whether it was really sent is not known: Android says so also when the person sent it to no one.
  const [wasOpened, setOpened] = useState(false);
  const sharing = useOneAtATime(async () => {
    const message = `Join ${page.store.name} on MarginKite: ${link}`;
    const { action } = await Share.share({ message });
    if (action !== Share.dismissedAction) setOpened(true);
  });
  const bar = (
    <BottomBar>
      <ErrorText message={sharing.error ? 'Could not open sharing. Try again.' : undefined} />
      <Button
        label={wasOpened ? 'Share again' : 'Share link'}
        variant={wasOpened ? 'secondary' : 'primary'}
        icon="share-outline"
        loading={sharing.isPending}
        onPress={() => sharing.run(undefined)}
      />
      {wasOpened ? <Button label="Done, I sent it" onPress={onDone} /> : null}
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <Card title="Send this link" icon="link-outline">
        <Text selectable>{link}</Text>
        <Text size="label" color="textMuted">
          {`For ${roleNames[role].toLowerCase()}. It works once, within 7 days, and is not shown again. Whoever opens it can join, so send it only to that person.`}
        </Text>
      </Card>
    </StoreScroll>
  );
}

function InviteForm({ page }: { page: Page<StoreSettings> }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>();
  const inviting = useInvite(page.store.id);
  const { data, isPending, isBusy } = inviting;
  const leave = useLeaveGuard({ filledIn: Boolean(data), busy: isPending, isBusy }, leaving);
  if (data) {
    const goBack = () => leave(() => router.dismissTo('/settings'));
    return <InviteLink {...data} page={page} onDone={goBack} />;
  }

  const bar = (
    <BottomBar>
      <ErrorText
        message={savingProblem(
          inviting.error,
          'If it is in the list of invites, cancel it there and make a new one.',
        )}
      />
      <Button
        label="Create link"
        loading={isPending}
        disabled={!role || page.isOutdated}
        onPress={() => role && inviting.run(role)}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <Card title="What may they do?" icon="shield-checkmark-outline">
        <ChoiceList
          choices={roleChoices}
          chosen={role}
          onChoose={(next) => {
            if (!isPending) setRole(next);
          }}
        />
        {role ? <Text color="textMuted">{roleMeans[role]}</Text> : null}
      </Card>
    </StoreScroll>
  );
}

export function InviteScreen() {
  return <AdminPage title="Invite someone">{(page) => <InviteForm page={page} />}</AdminPage>;
}
