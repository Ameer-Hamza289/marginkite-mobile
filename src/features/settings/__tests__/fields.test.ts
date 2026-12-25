import { changesOf, localeEffect, problemsOf } from '../fields';

const saved = { name: 'Pearl House', currency: 'PKR', timezone: 'Asia/Karachi', localeSet: true };

it('sends nothing for what only looks different', () => {
  expect(
    changesOf({ name: ' Pearl  House ', currency: 'pkr', timezone: 'Asia/Karachi ' }, saved),
  ).toEqual({});
});

it('sends what was changed, tidied', () => {
  expect(changesOf({ ...saved, currency: ' aed' }, saved)).toEqual({ currency: 'AED' });
});

it('sends a guess of the server along only with the other half of it', () => {
  const guessed = { ...saved, localeSet: false };
  expect(changesOf({ ...saved, name: 'Pearl' }, guessed)).toEqual({ name: 'Pearl' });
  expect(changesOf({ ...saved, timezone: 'Asia/Dubai' }, guessed)).toEqual({
    currency: 'PKR',
    timezone: 'Asia/Dubai',
  });
});

it('says what a new currency or time zone does, and only for what is new', () => {
  const effect = localeEffect(saved, { currency: 'AED', timezone: 'Asia/Karachi' });
  expect(effect).toMatch(/Rs 4,500 becomes AED.4,500\. Nothing is converted\.$/);
  expect(localeEffect(saved, { timezone: 'Asia/Dubai' })).toBe(
    'Days start and end by Asia/Dubai instead of Asia/Karachi.',
  );
});

it('accepts what the server accepts', () => {
  expect(problemsOf(saved)).toEqual({});
  expect(problemsOf({ ...saved, currency: ' usd ' })).toEqual({});
});

it.each([
  ['name', '  '],
  ['currency', 'PK'],
  ['currency', ''],
  ['timezone', ''],
  ['timezone', 'Lahore'],
])('names what is wrong with %s: "%s"', (field, typed) => {
  expect(Object.keys(problemsOf({ ...saved, [field]: typed }))).toEqual([field]);
});
