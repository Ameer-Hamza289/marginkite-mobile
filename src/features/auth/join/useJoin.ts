import { ApiError, useOneAtATime } from '@/shared/api';

import { authApi, type NewAccount } from '../api';
import { endSession } from '../endSession';
import { useSession } from '../SessionProvider';

/** The account is there, and in the store. All that is left is to log in. */
export class AccountReady extends Error {}

const isCertain = (error: unknown) =>
  error instanceof ApiError && !['server', 'timeout', 'network', 'bad-reply'].includes(error.kind);

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'It failed.');

/** After a failure that leaves open whether it was done, says so: the link works only once. */
async function orSayWhatToDo(change: Promise<unknown>, whatToDo: string) {
  try {
    await change;
  } catch (error) {
    if (isCertain(error)) throw error;
    throw new Error(`${messageOf(error)} ${whatToDo}`, { cause: error });
  }
}

type Input = { account: NewAccount; isNew: boolean };

/** Joins the store of an invite as someone who is not logged in, and logs them in. */
export function useJoin(invite: string) {
  const { signIn } = useSession();

  const joinAsNew = async (account: NewAccount) => {
    await orSayWhatToDo(
      authApi.signUp(account, invite),
      'Your account may be there all the same. Try to log in with it first.',
    );
    try {
      await signIn((await authApi.logIn(account.email, account.password)).token);
    } catch {
      throw new AccountReady('Your account is ready. Log in with it to go on.');
    }
  };
  const joinWithAccount = async ({ email, password }: NewAccount) => {
    const { token } = await authApi.logIn(email, password);
    try {
      await orSayWhatToDo(
        authApi.acceptInvite(token, invite),
        'You may have joined all the same. Log in to look.',
      );
      await signIn(token);
    } catch (error) {
      // Nobody will ever hold this token, so it should not stay valid on the server.
      endSession(token);
      throw error;
    }
  };

  return useOneAtATime(({ account, isNew }: Input) => {
    const { name, email, password } = account;
    const tidy = { name: name.trim(), email: email.trim(), password };
    return isNew ? joinAsNew(tidy) : joinWithAccount(tidy);
  });
}
