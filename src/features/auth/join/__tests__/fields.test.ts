import { inviteIn, problemsOf } from '../fields';

it.each([
  ['https://marginkite.example/login?invite=ab_C-1', 'ab_C-1'],
  ['Join Pearl House on MarginKite: https://marginkite.example/login?invite=abc ', 'abc'],
  ['https://marginkite.example/login?next=x&invite=abc&more=1', 'abc'],
  ['https://marginkite.example/login', undefined],
  ['https://marginkite.example/login?invite=', undefined],
  ['', undefined],
])('finds the invite in "%s"', (pasted, invite) => {
  expect(inviteIn(pasted)).toBe(invite);
});

const right = { name: 'Bilal', email: 'bilal@example.com', password: 'ten-letters' };

it('asks for a name and a long password only for a new account', () => {
  const old = { ...right, name: ' ', password: 'short' };
  expect(problemsOf(right, true)).toEqual({});
  expect(problemsOf(old, false)).toEqual({});
  expect(Object.keys(problemsOf(old, true))).toEqual(['name', 'password']);
});

it.each(['', 'bilal', 'bilal@example', 'a b@example.com'])('refuses the email "%s"', (email) => {
  expect(Object.keys(problemsOf({ ...right, email }, false))).toEqual(['email']);
});
