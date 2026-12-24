import { comparisonFor, daysOf, pathOfPicked, problemWith } from '../periods';

/** The two periods behind a route, as "from to | from to". */
function periods(path: string, day: string, against?: string) {
  const found = comparisonFor(path, day, against);
  return found && [found.now, found.before].map(({ from, to }) => `${from} ${to}`).join(' | ');
}

it.each([
  ['today', '2027-01-01', '2027-01-01 2027-01-01 | 2026-12-31 2026-12-31'],
  ['week on a Monday', '2026-12-21', '2026-12-21 2026-12-21 | 2026-12-14 2026-12-14'],
  ['week on a Sunday', '2026-12-27', '2026-12-21 2026-12-27 | 2026-12-14 2026-12-20'],
  ['year', '2026-03-05', '2026-01-01 2026-03-05 | 2025-01-01 2025-03-05'],
  // Last year had no February 29.
  ['year on a leap day', '2028-02-29', '2028-01-01 2028-02-29 | 2027-01-01 2027-02-28'],
])('compares the same days: %s', (name, day, expected) => {
  expect(periods(name.split(' ')[0]!, day)).toBe(expected);
});

it.each([
  ['a month that is over', '2025-12', undefined, '2025-12-01 2025-12-31 | 2025-11-01 2025-11-30'],
  ['this month so far', '2026-01', undefined, '2026-01-01 2026-01-15 | 2025-12-01 2025-12-15'],
  ['the year before', '2026-01', 'year', '2026-01-01 2026-01-15 | 2025-01-01 2025-01-15'],
])('compares a month: %s', (_, month, against, expected) => {
  expect(periods(month, '2026-01-15', against)).toBe(expected);
});

it('never runs past the end of a shorter month', () => {
  expect(periods('2026-03', '2026-03-31')).toBe('2026-03-01 2026-03-31 | 2026-02-01 2026-02-28');
});

it('compares two periods someone picked', () => {
  const now = { from: '2026-01-10', to: '2026-01-15' };
  const before = { from: '2025-12-30', to: '2026-01-04' };
  expect(periods(pathOfPicked(now, before), '2026-01-15')).toBe(
    '2026-01-10 2026-01-15 | 2025-12-30 2026-01-04',
  );
});

it.each([
  'constructor',
  '2026-13',
  '2026-02',
  '2026-01-10',
  // The right digits, but no such days.
  '2025-13-01_2025-13-01_2025-13-01_2025-13-01',
  '2025-02-30_2025-03-01_2025-01-01_2025-01-02',
  // Ends before it starts.
  '2026-01-15_2026-01-10_2026-01-01_2026-01-02',
])('has nothing to compare for: %s', (path) => {
  expect(comparisonFor(path, '2026-01-15')).toBeUndefined();
});

it.each([
  ['', '2026-01-01', 'Pick the first and the last day'],
  ['2026-01-02', '2026-01-01', 'The last day is before the first one'],
  ['2026-01-02', '2026-01-16', 'Pick days up to today'],
  ['2024-12-01', '2026-01-15', 'Pick at most 400 days'],
  ['2024-12-12', '2026-01-15', undefined],
])('says what is wrong with %s to %s', (from, to, problem) => {
  expect(problemWith({ from, to }, '2026-01-15')).toBe(problem);
});

it.each([
  ['2026-01-05', '2026-01-05', 'Jan 5, 2026'],
  ['2026-01-05', '2026-01-09', 'Jan 5 – Jan 9, 2026'],
  ['2025-12-30', '2026-01-04', 'Dec 30, 2025 – Jan 4, 2026'],
])('writes %s to %s', (from, to, words) => {
  expect(daysOf({ from, to })).toBe(words);
});
