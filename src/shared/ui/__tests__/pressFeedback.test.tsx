import { fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { DateField, TextField, usePressFeedback } from '@/shared/ui';

afterEach(() => jest.restoreAllMocks());

describe('press feedback', () => {
  it('ripples on Android, over what is pressed', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = await renderHook(() => usePressFeedback());

    expect(result.current.android_ripple).toEqual(expect.objectContaining({ foreground: true }));
    expect(result.current.pressedStyle(true)).toBeNull();
  });

  it('ripples in the ink of a filled control, so that it shows on its colour', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { result } = await renderHook(() => usePressFeedback(0.8, '#ffffff'));

    expect(result.current.android_ripple?.color).toBe('#ffffff40');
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
    await render(
      <TextField
        label="Search orders"
        value="lahore"
        onClear={onClear}
        clearLabel="Clear search"
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('calls an unnamed way to clear by what it does', async () => {
    await render(<TextField label="Note" value="Call after 5" onClear={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Clear text' })).toBeOnTheScreen();
  });

  it('offers nothing to clear while the field is empty', async () => {
    await render(
      <TextField label="Search orders" value="" onClear={jest.fn()} clearLabel="Clear search" />,
    );

    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeOnTheScreen();
  });
});

describe('a date field', () => {
  it('ripples on Android when pressed, before its calendar opens', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await render(<DateField label="Date" value="2026-01-15" onChange={jest.fn()} />);
    const box = screen.getByRole('button', { name: 'Date: Jan 15, 2026' });

    expect(box.props.nativeForegroundAndroid).toEqual(
      expect.objectContaining({ type: 'RippleAndroid' }),
    );
  });
});
