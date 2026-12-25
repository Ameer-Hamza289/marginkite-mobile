import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, Keyboard, type KeyboardEvent, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { spacing } from '@/shared/theme';
import { BottomBar, Text } from '@/shared/ui';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** Lets a test move the keyboard as an iPhone does. */
function fakeKeyboard() {
  const listeners = new Map<string, (event: KeyboardEvent) => void>();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    listeners.set(name, listener as (event: KeyboardEvent) => void);
    return { remove: () => listeners.delete(name) } as ReturnType<typeof Keyboard.addListener>;
  });
  const screenBottom = Dimensions.get('window').height;
  return {
    show: (height: number) =>
      listeners.get('keyboardWillShow')?.({
        endCoordinates: { screenY: screenBottom - height, height, screenX: 0, width: 390 },
      } as KeyboardEvent),
    hide: () => listeners.get('keyboardWillHide')?.({} as KeyboardEvent),
  };
}

/** Places the bar at the very bottom of the screen, as a page puts it. */
function barAtTheBottom() {
  // React Native's test setup answers every view's measure through this one object.
  const { default: native } = jest.requireActual<{
    default: { measureInWindow: jest.Mock };
  }>('@react-native/jest-preset/jest/MockNativeMethods');
  const screenBottom = Dimensions.get('window').height;
  native.measureInWindow.mockImplementation((done: (...at: number[]) => void) =>
    done(0, screenBottom - 80, 390, 80),
  );
}

const below = () => StyleSheet.flatten(screen.getByTestId('bottom-bar').props.style).paddingBottom;

async function openBar() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <BottomBar>
        <Text>Save changes</Text>
      </BottomBar>
      <Text>On the page</Text>
    </SafeAreaProvider>,
  );
}

afterEach(() => jest.restoreAllMocks());

describe('the bottom bar', () => {
  it('rises above the keyboard on an iPhone, where a number pad has no key to close it', async () => {
    const keyboard = fakeKeyboard();
    barAtTheBottom();
    await openBar();
    expect(below()).toBe(spacing.md + 34);

    await act(async () => keyboard.show(300));
    expect(below()).toBe(Platform.OS === 'ios' ? spacing.md + 300 : spacing.md + 34);

    await act(async () => keyboard.hide());
    expect(below()).toBe(spacing.md + 34);
  });

  it('lets its words grow with large text only so far, so that it does not cover the page', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <BottomBar>
          <Text>Order total</Text>
        </BottomBar>
        <Text>On the page</Text>
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Order total').props.maxFontSizeMultiplier).toBe(1.4);
    expect(screen.getByText('On the page').props.maxFontSizeMultiplier).toBeUndefined();
  });
});
