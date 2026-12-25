import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BottomBar, Text } from '@/shared/ui';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe('the bottom bar', () => {
  it('rises above the keyboard on an iPhone, where a number pad has no key to close it', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <BottomBar>
          <Text>Save changes</Text>
        </BottomBar>
      </SafeAreaProvider>,
    );

    // It makes room for the keyboard below itself, so the step stays on screen while typing.
    const rising = screen.getByTestId('bottom-bar-rise');
    expect(rising).toContainElement(screen.getByTestId('bottom-bar'));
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
