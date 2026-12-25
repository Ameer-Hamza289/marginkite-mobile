import type { NewAccount } from '../api';

/** The secret part of an invite link, wherever it is in what was pasted: people paste the whole message. */
export const inviteIn = (pasted: string) => /[?&]invite=([\w-]+)/.exec(pasted)?.[1];

export type Problems = Partial<Record<keyof NewAccount, string>>;

/** The server's rule for a new password. */
export const newPasswordRule = 'Use at least 10 letters, numbers or signs';
const SHORTEST_PASSWORD = 10;

const isEmail = (typed: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(typed.trim());

/** What is wrong with what was typed, by the server's own rules. An existing password can be older than those. */
export function problemsOf({ name, email, password }: NewAccount, isNew: boolean): Problems {
  const problems: Problems = {};
  if (isNew && !name.trim()) problems.name = 'Enter your name';
  if (!isEmail(email)) problems.email = 'Enter an email address, such as sana@example.com';
  if (!password) problems.password = 'Enter a password';
  else if (isNew && password.length < SHORTEST_PASSWORD) problems.password = newPasswordRule;
  return problems;
}
