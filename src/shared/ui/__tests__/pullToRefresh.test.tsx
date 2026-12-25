import { act, render, screen } from '@testing-library/react-native';

import { lightColors } from '@/shared/theme';

import { PullToRefresh } from '../PullToRefresh';

jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'spinner' }),
  };
});

const page = (isReading: boolean, onRefresh = jest.fn()) => (
  <PullToRefresh refreshing={isReading} onRefresh={onRefresh} />
);
const isShown = () => screen.getByTestId('spinner').props.refreshing;
const pull = () => screen.getByTestId('spinner').props.onRefresh();

// Starting it while its page closes ends the app on Android, and a page that saved something does just that.
it('does not show what is read again without anyone pulling', async () => {
  await render(page(false));
  await screen.rerender(page(true));
  expect(isShown()).toBe(false);
});

it('shows a pull until everything has been read again', async () => {
  const onRefresh = jest.fn();
  await render(page(false, onRefresh));
  await act(pull);
  await screen.rerender(page(true, onRefresh));
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(isShown()).toBe(true);

  await screen.rerender(page(false, onRefresh));
  expect(isShown()).toBe(false);
  // The next time nobody pulled.
  await screen.rerender(page(true, onRefresh));
  expect(isShown()).toBe(false);
});

it('shows a pull while it is being read again already', async () => {
  await render(page(true));
  expect(isShown()).toBe(false);
  await act(pull);
  expect(isShown()).toBe(true);
});

// Android ignores the tint, and its own white disc glares in dark mode.
it('gives the spinner the brand colour on its surface on Android too', async () => {
  await render(page(false));
  const spinner = screen.getByTestId('spinner').props;
  expect(spinner.colors).toEqual([lightColors.brand]);
  expect(spinner.progressBackgroundColor).toBe(lightColors.surface);
});
