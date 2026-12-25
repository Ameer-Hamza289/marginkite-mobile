import { useRouter } from 'expo-router';
import { useState } from 'react';

import {
  Button,
  Card,
  ErrorText,
  type Question,
  Text,
  TextField,
  useLeaveGuard,
} from '@/shared/ui';

import type { NewAccount } from '../api';
import { PasswordField } from '../PasswordField';
import { newPasswordRule, type Problems, problemsOf } from './fields';
import { LogInInstead, useJoin } from './useJoin';

type Props = {
  invite: string;
  /** They were logged in a moment ago. */
  hasAccount: boolean;
  /** Why they are not anymore. */
  notice?: string;
  onJoined: () => void;
};

/** All that is left is to log in. */
function Ready({ title, message }: Pick<LogInInstead, 'title' | 'message'>) {
  const router = useRouter();
  return (
    <Card title={title} icon="log-in-outline">
      <Text>{message}</Text>
      <Button label="Log in" onPress={() => router.dismissTo('/login')} />
    </Card>
  );
}

const stayWhileJoining: Question = {
  title: 'Leave while you are joining?',
  text: 'It goes on without this page, and you are logged in once it is done.',
  yes: 'Leave',
  no: 'Stay',
};

function useAccountForm({ invite, hasAccount, onJoined }: Props) {
  const [isNew, setNew] = useState(!hasAccount);
  const [account, setAccount] = useState<NewAccount>({ name: '', email: '', password: '' });
  const [problems, setProblems] = useState<Problems>({});
  const { run, forgetError, isPending, isBusy, error } = useJoin(invite);
  const leave = useLeaveGuard(
    { filledIn: false, busy: isPending, isBusy },
    { discard: stayWhileJoining, leaveIt: stayWhileJoining },
  );

  const field = (key: keyof NewAccount) => ({
    value: account[key],
    error: problems[key],
    editable: !isPending,
    onChangeText: (typed: string) => {
      setAccount((before) => ({ ...before, [key]: typed }));
      setProblems({});
    },
  });
  const submit = () => {
    const found = problemsOf(account, isNew);
    setProblems(found);
    if (!Object.keys(found).length) run({ account, isNew }, () => leave(onJoined));
  };
  const swap = () => {
    setNew(!isNew);
    setProblems({});
    forgetError();
  };
  return { isNew, field, submit, swap, isPending, error };
}

/** For someone who is not logged in: a new account, or the one they have. */
export function AccountForm(props: Props) {
  const { isNew, field, submit, swap, isPending, error } = useAccountForm(props);

  if (error instanceof LogInInstead) return <Ready title={error.title} message={error.message} />;
  return (
    <>
      <Card title={isNew ? 'Your new account' : 'Your account'} icon="person-outline">
        {isNew ? (
          <TextField {...field('name')} label="Your name" testID="name" autoComplete="name" />
        ) : null}
        <TextField
          {...field('email')}
          label="Email"
          testID="email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <PasswordField
          {...field('password')}
          rule={isNew ? newPasswordRule : undefined}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          onSubmitEditing={submit}
        />
      </Card>
      <ErrorText message={error?.message ?? props.notice} />
      <Button
        label={isNew ? 'Make account and join' : 'Log in and join'}
        loading={isPending}
        onPress={submit}
      />
      <Button
        label={isNew ? 'I have an account already' : 'Make a new account'}
        variant="quiet"
        disabled={isPending}
        onPress={swap}
      />
    </>
  );
}
