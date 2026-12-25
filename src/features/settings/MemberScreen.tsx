import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type Page, useStoreChange } from '@/features/business';
import { Button, Card, ChoiceList, EmptyState, ErrorText, questions, Text } from '@/shared/ui';

import { AdminPage } from './AdminPage';
import {
  changeRole,
  type Member,
  removeMember,
  type Role,
  STORE_SETTINGS,
  type StoreSettings,
} from './api';
import { roleChoices, roleMeans } from './words';

const REMOVE = 'remove';
type Change = Role | typeof REMOVE;

type FormProps = {
  member: Member;
  storeName: string;
  chosen: Role;
  onChoose: (role: Role) => void;
  onSave: (change: Change) => void;
  sending?: Change;
  isDisabled: boolean;
};

function MemberForm(props: FormProps) {
  const { member, storeName, chosen, onChoose, onSave, sending, isDisabled } = props;
  const remove = async () => {
    const isSure = await questions.ask({
      title: `Remove ${member.name}?`,
      text: `They lose access to ${storeName} right away. You can invite them again later.`,
      yes: 'Remove',
      destructive: true,
    });
    if (isSure) onSave(REMOVE);
  };
  return (
    <>
      <Card title={member.name} icon="person-outline">
        <Text color="textMuted">{member.email}</Text>
      </Card>
      <Card title="Role" icon="shield-checkmark-outline">
        <ChoiceList choices={roleChoices} chosen={chosen} onChoose={onChoose} />
        <Text color="textMuted">{roleMeans[chosen]}</Text>
      </Card>
      <Button
        label="Save"
        loading={sending !== undefined && sending !== REMOVE}
        disabled={isDisabled || chosen === member.role}
        onPress={() => onSave(chosen)}
      />
      <Button
        label="Remove from the team"
        variant="quiet"
        loading={sending === REMOVE}
        disabled={isDisabled}
        onPress={() => void remove()}
      />
    </>
  );
}

const mayBeChanged = ({ id, role }: Member, { user }: StoreSettings) =>
  role !== 'owner' && id !== user.id;

const NoForm = ({ isMember }: { isMember: boolean }) =>
  isMember ? (
    <EmptyState
      title="This cannot be changed"
      message="Nobody changes the role of the owner, or their own."
    />
  ) : (
    <EmptyState
      title="Not in the team"
      message="They may have been removed. Go back to see the team."
    />
  );

function MemberPage({ data, store, isOutdated, isReading }: Page<StoreSettings>) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const member = data.members.find((one) => one.id === id);
  const [picked, setPicked] = useState<Role>();
  const [sending, setSending] = useState<Change>();
  // Here rather than in the form: that goes away once the person is off the list, just before the page closes.
  const saving = useStoreChange({
    storeId: store.id,
    change: (token, change: Change) =>
      change === REMOVE ? removeMember(token, id) : changeRole(token, id, change),
    stale: [STORE_SETTINGS],
    next: '/settings',
    ifUnclear: 'Look in the team to see whether it was.',
    isFilledIn: member !== undefined && picked !== undefined && picked !== member.role,
  });

  if (!member || !mayBeChanged(member, data)) return <NoForm isMember={Boolean(member)} />;
  return (
    <>
      <MemberForm
        member={member}
        storeName={store.name}
        chosen={picked ?? member.role}
        onChoose={(role) => {
          if (!saving.isPending) setPicked(role);
        }}
        onSave={(change) => {
          setSending(change);
          saving.run(change);
        }}
        sending={saving.isPending ? sending : undefined}
        isDisabled={isOutdated || isReading || saving.isPending}
      />
      <ErrorText message={saving.problem} />
    </>
  );
}

export function MemberScreen() {
  return <AdminPage title="Team member">{(page) => <MemberPage {...page} />}</AdminPage>;
}
