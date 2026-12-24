import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';

import { LoadingState } from '@/shared/ui';

type Listener = (enabled: boolean) => void;

function reduceMotion(enabled: boolean) {
  const listeners: Listener[] = [];
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(enabled);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener as Listener);
    return { remove: jest.fn() } as never;
  });
  return { change: (next: boolean) => listeners.forEach((listener) => listener(next)) };
}

afterEach(() => jest.restoreAllMocks());

describe('loading outlines', () => {
  it('names the wait for screen readers while a list is drawn in outline', async () => {
    reduceMotion(false);
    await render(<LoadingState label="Loading your orders" shape="list" />);

    expect(screen.getByRole('progressbar', { name: 'Loading your orders' })).toBeOnTheScreen();
  });

  it('names the wait for a page in outline too', async () => {
    reduceMotion(false);
    await render(<LoadingState label="Loading the order" shape="page" />);

    expect(screen.getByRole('progressbar', { name: 'Loading the order' })).toBeOnTheScreen();
  });

  it('pulses once for the whole screen when movement is fine', async () => {
    reduceMotion(false);
    const loop = jest.spyOn(Animated, 'loop');
    await render(<LoadingState label="Loading your orders" shape="list" />);

    await waitFor(() => expect(loop).toHaveBeenCalledTimes(1));
  });

  it('keeps still when the phone asks for less movement, and starts when that changes', async () => {
    const motion = reduceMotion(true);
    const loop = jest.spyOn(Animated, 'loop');
    await render(<LoadingState label="Loading your orders" shape="page" />);
    await act(async () => {});

    expect(loop).not.toHaveBeenCalled();
    await act(async () => motion.change(false));
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('stops listening once the outline is gone', async () => {
    reduceMotion(false);
    const { unmount } = await render(<LoadingState label="Loading your orders" shape="list" />);

    await act(async () => unmount());

    const subscription = jest.mocked(AccessibilityInfo.addEventListener).mock.results[0]?.value;
    expect(subscription.remove).toHaveBeenCalled();
  });
});
