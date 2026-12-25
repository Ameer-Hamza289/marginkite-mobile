import { changesOf, problemsOf } from '../fields';

const saved = { name: 'Pearl House', currency: 'PKR', timezone: 'Asia/Karachi' };

it('sends nothing for what only looks different', () => {
  expect(
    changesOf({ name: ' Pearl  House ', currency: 'pkr', timezone: 'Asia/Karachi ' }, saved),
  ).toEqual({});
});

it('sends what was changed, tidied', () => {
  expect(changesOf({ ...saved, currency: ' aed' }, saved)).toEqual({ currency: 'AED' });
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
