import { ApiError, useOneAtATime } from '@/shared/api';

import { authApi, type NewAccount } from '../api';
import { endSession } from '../endSession';
import { useSession } from '../SessionProvider';

/**
 * The link has been used, or may have been. It works only once, so trying again would be refused even for
 * someone who is in the store by now: what is left is to log in the usual way.
 */
export class LogInInstead extends Error {
  constructor(
    readonly title: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

const inTheTeam = (cause: unknown) =>
  new LogInInstead('You are in the team', 'Log in to go on.', { cause });
const maybeInTheTeam = (cause: unknown) =>
  new LogInInstead(
    'You may be in the team already',
    'The answer did not arrive. Log in to see. If the store is not there, open the invite link again.',
    { cause },
  );

const nothingHappened = (error: unknown) =>
  error instanceof ApiError && !['server', 'timeout', 'network', 'bad-reply'].includes(error.kind);

/** For a change that uses up the link. */
async function usingTheLink(change: Promise<unknown>) {
  try {
    await change;
  } catch (error) {
    throw nothingHappened(error) ? error : maybeInTheTeam(error);
  }
}

type Input = { account: NewAccount; isNew: boolean };

/** Joins the store of an invite as someone who is not logged in, and logs them in. */
export function useJoin(invite: string) {
  const { signIn } = useSession();

  /** Once they are in the team, so whatever goes wrong here can be made good by logging in. */
  const enter = async (token: string) => {
    try {
      await signIn(token);
    } catch (error) {
      // Nobody will ever hold this token, so it should not stay valid on the server.
      endSession(token);
      throw inTheTeam(error);
    }
  };
  const joinAsNew = async (account: NewAccount) => {
    await usingTheLink(authApi.signUp(account, invite));
    const { token } = await authApi.logIn(account.email, account.password).catch((error) => {
      throw inTheTeam(error);
    });
    await enter(token);
  };
  const joinWithAccount = async ({ email, password }: NewAccount) => {
    const { token } = await authApi.logIn(email, password);
    try {
      await usingTheLink(authApi.acceptInvite(token, invite));
    } catch (error) {
      endSession(token);
      throw error;
    }
    await enter(token);
  };

  return useOneAtATime(({ account, isNew }: Input) => {
    const { name, email, password } = account;
    const tidy = { name: name.trim(), email: email.trim(), password };
    return isNew ? joinAsNew(tidy) : joinWithAccount(tidy);
  });
}
