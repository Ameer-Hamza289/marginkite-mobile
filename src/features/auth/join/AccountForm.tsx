import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button, Card, ErrorText, Text, TextField } from '@/shared/ui';

import type { NewAccount } from '../api';
import { PasswordField } from '../PasswordField';
import { type Problems, problemsOf } from './fields';
import { AccountReady, useJoin } from './useJoin';

/** The account is there, and all that is left is to log in with it. */
function Ready({ message }: { message: string }) {
  const router = useRouter();
  return (
    <Card title="You are in the team" icon="checkmark-circle-outline">
      <Text>{message}</Text>
      <Button label="Log in" onPress={() => router.replace('/login')} />
    </Card>
  );
}

function useAccountForm(invite: string, onJoined: () => void) {
  const [isNew, setNew] = useState(true);
  const [account, setAccount] = useState<NewAccount>({ name: '', email: '', password: '' });
  const [problems, setProblems] = useState<Problems>({});
  const { run, forgetError, isPending, error } = useJoin(invite);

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
    if (!Object.keys(found).length) run({ account, isNew }, onJoined);
  };
  const swap = () => {
    setNew(!isNew);
    setProblems({});
    forgetError();
  };
  return { isNew, field, submit, swap, isPending, error };
}

type Props = { invite: string; onJoined: () => void };

/** For someone who is not logged in: a new account, or the one they have. */
export function AccountForm({ invite, onJoined }: Props) {
  const { isNew, field, submit, swap, isPending, error } = useAccountForm(invite, onJoined);

  if (error instanceof AccountReady) return <Ready message={error.message} />;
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
          autoComplete={isNew ? 'new-password' : 'current-password'}
          onSubmitEditing={submit}
        />
      </Card>
      <ErrorText message={error?.message} />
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
