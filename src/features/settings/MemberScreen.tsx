import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type Page, StoreScroll, useStoreChange } from '@/features/business';
import {
  BottomBar,
  Button,
  Card,
  ChoiceList,
  EmptyState,
  ErrorText,
  questions,
  Text,
} from '@/shared/ui';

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

/** Asked only when it is about an admin, who can do everything here but change the owner. */
function mayGive(role: Role, { name, role: before }: Member) {
  if (role !== 'admin' && before !== 'admin') return true;
  const gets = role === 'admin';
  return questions.ask({
    title: gets ? `Make ${name} an admin?` : `Take admin from ${name}?`,
    text: gets
      ? 'They can change the store, its connections and the team, and remove anyone but the owner.'
      : 'They can no longer change the store, its connections or the team.',
    yes: gets ? 'Make admin' : 'Take it',
    destructive: !gets,
  });
}

type FormProps = {
  page: Page<StoreSettings>;
  member: Member;
  chosen: Role;
  onChoose: (role: Role) => void;
  onSave: (change: Change) => void;
  sending?: Change;
  problem?: string;
};

function MemberForm(props: FormProps) {
  const { page, member, chosen, onChoose, onSave, sending, problem } = props;
  const isDisabled = page.isOutdated || page.isReading || sending !== undefined;
  const save = async () => {
    if (await mayGive(chosen, member)) onSave(chosen);
  };
  const remove = async () => {
    const isSure = await questions.ask({
      title: `Remove ${member.name}?`,
      text: `They lose access to ${page.store.name} right away. You can invite them again later.`,
      yes: 'Remove',
      destructive: true,
    });
    if (isSure) onSave(REMOVE);
  };
  const bar = (
    <BottomBar>
      <ErrorText message={problem} />
      <Button
        label="Save"
        loading={sending !== undefined && sending !== REMOVE}
        disabled={isDisabled || chosen === member.role}
        onPress={() => void save()}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <Card title={member.name} icon="person-outline">
        <Text color="textMuted">{member.email}</Text>
      </Card>
      <Card title="Role" icon="shield-checkmark-outline">
        <ChoiceList choices={roleChoices} chosen={chosen} onChoose={onChoose} />
        <Text color="textMuted">{roleMeans[chosen]}</Text>
      </Card>
      <Button
        label="Remove from the team"
        variant="quietDanger"
        loading={sending === REMOVE}
        disabled={isDisabled}
        onPress={() => void remove()}
      />
    </StoreScroll>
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

function MemberPage({ page }: { page: Page<StoreSettings> }) {
  const { data, store } = page;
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

  if (!member || !mayBeChanged(member, data)) {
    return (
      <StoreScroll page={page}>
        <NoForm isMember={Boolean(member)} />
      </StoreScroll>
    );
  }
  return (
    <MemberForm
      page={page}
      member={member}
      chosen={picked ?? member.role}
      onChoose={(role) => {
        if (!saving.isPending) setPicked(role);
      }}
      onSave={(change) => {
        setSending(change);
        saving.run(change);
      }}
      sending={saving.isPending ? sending : undefined}
      problem={saving.problem}
    />
  );
}

export function MemberScreen() {
  return <AdminPage title="Team member">{(page) => <MemberPage page={page} />}</AdminPage>;
}
