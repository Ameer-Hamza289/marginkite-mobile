import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useSameStore, useToken } from '@/features/auth';
import { savingProblem } from '@/features/business';
import { useOneAtATime } from '@/shared/api';
import { whenText } from '@/shared/format';
import { Button, Card, DetailRow, ErrorText, questions } from '@/shared/ui';

import { cancelInvite, type Invite, STORE_SETTINGS, type StoreSettings } from './api';
import { roleNames } from './words';

type Props = {
  settings: StoreSettings;
  mayManage: boolean;
  timezone: string;
  isOutdated: boolean;
};

export function Members({ settings: { members, user }, mayManage }: Props) {
  const router = useRouter();
  return (
    <Card title="Team" icon="people-outline">
      {members.map(({ id, name, email, role }) => {
        const isMe = id === user.id;
        const mayChange = mayManage && !isMe && role !== 'owner';
        const open = () => router.push({ pathname: '/settings/member/[id]', params: { id } });
        return (
          <DetailRow
            key={id}
            title={isMe ? `${name} (you)` : name}
            details={email}
            value={roleNames[role]}
            onPress={mayChange ? open : undefined}
          />
        );
      })}
      {mayManage ? (
        <Button
          label="Invite someone"
          variant="secondary"
          icon="person-add-outline"
          onPress={() => router.push('/settings/invite')}
        />
      ) : null}
    </Card>
  );
}

function useCancelInvite(storeId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const sameStore = useSameStore(storeId);
  return useOneAtATime(async (id: string) => {
    await sameStore();
    try {
      await cancelInvite(token, id);
    } finally {
      // Also after a failure: it may have been cancelled all the same.
      await queryClient.invalidateQueries({ queryKey: [STORE_SETTINGS, storeId] });
    }
  });
}

/** Links that nobody has used yet. */
export function Invites({ settings, mayManage, timezone, isOutdated }: Props) {
  const cancelling = useCancelInvite(settings.store.id);
  const [last, setLast] = useState<string>();
  const problem = savingProblem(cancelling.error, 'Look whether the invite is still here.');
  if (!settings.invites.length && !problem) return null;

  const cancel = async ({ id, role }: Invite) => {
    const isSure = await questions.ask({
      title: 'Cancel this invite?',
      text: `The link for ${roleNames[role].toLowerCase()} stops working. Someone who has used it already stays in the team.`,
      yes: 'Cancel invite',
      no: 'Keep it',
      destructive: true,
    });
    if (!isSure) return;
    setLast(id);
    cancelling.run(id);
  };
  return (
    <Card title="Invites not used yet" icon="mail-outline">
      {settings.invites.map((invite) => (
        <DetailRow
          key={invite.id}
          title={roleNames[invite.role]}
          details={`Ends ${whenText(timezone, invite.expires_at, new Date())}`}
          value={cancelling.isPending && last === invite.id ? 'Cancelling' : undefined}
          note={mayManage && !cancelling.isPending ? 'Cancel' : undefined}
          onPress={
            mayManage && !isOutdated && !cancelling.isPending
              ? () => void cancel(invite)
              : undefined
          }
        />
      ))}
      <ErrorText message={problem} />
    </Card>
  );
}
