import { fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { TextField, usePressFeedback } from '@/shared/ui';

afterEach(() => jest.restoreAllMocks());

describe('press feedback', () => {
  it('ripples on Android, over what is pressed', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = await renderHook(() => usePressFeedback());

    expect(result.current.android_ripple).toEqual(expect.objectContaining({ foreground: true }));
    expect(result.current.pressedStyle(true)).toBeNull();
  });

  it('dims instead on the iPhone, where a ripple would look foreign', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const { result } = await renderHook(() => usePressFeedback(0.6));

    expect(result.current.android_ripple).toBeUndefined();
    expect(result.current.pressedStyle(true)).toEqual({ opacity: 0.6 });
    expect(result.current.pressedStyle(false)).toBeNull();
  });
});

describe('clearing a field', () => {
  it('offers to clear once something is typed, and clears it', async () => {
    const onClear = jest.fn();
    await render(<TextField label="Search orders" value="lahore" onClear={onClear} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search orders' }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('offers nothing to clear while the field is empty', async () => {
    await render(<TextField label="Search orders" value="" onClear={jest.fn()} />);

    expect(screen.queryByRole('button', { name: 'Clear search orders' })).not.toBeOnTheScreen();
  });
});
