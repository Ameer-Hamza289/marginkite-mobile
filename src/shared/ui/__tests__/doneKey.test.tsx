import { fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, Platform } from 'react-native';

import { TextField } from '@/shared/ui';

describe('a number field on an iPhone', () => {
  it('has a Done key above the number pad, which has no key of its own to close it', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await render(<TextField label="Amount" keyboardType="decimal-pad" value="" />);

    if (Platform.OS !== 'ios') {
      expect(screen.queryByRole('button', { name: 'Close the keyboard' })).not.toBeOnTheScreen();
      return;
    }
    expect(screen.getByLabelText('Amount').props.inputAccessoryViewID).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close the keyboard' }));
    expect(dismiss).toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it('has none for a keyboard that closes by itself', async () => {
    await render(<TextField label="Name" value="" />);

    expect(screen.queryByRole('button', { name: 'Close the keyboard' })).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.inputAccessoryViewID).toBeUndefined();
  });
});
