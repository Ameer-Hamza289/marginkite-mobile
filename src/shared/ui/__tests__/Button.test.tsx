import { fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { Button } from '@/shared/ui';

const button = () => screen.getByRole('button', { name: 'Book courier' });

describe('Button', () => {
  it('runs its action when pressed', async () => {
    const onPress = jest.fn();
    await render(<Button label="Book courier" onPress={onPress} />);

    await fireEvent.press(button());

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('closes the keyboard, so the page stays at what the press brings', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await render(<Button label="Book courier" onPress={jest.fn()} />);
    await fireEvent.press(button());
    expect(dismiss).toHaveBeenCalled();
  });

  it('cannot be pressed while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Book courier" onPress={onPress} disabled />);

    await fireEvent.press(button());

    expect(onPress).not.toHaveBeenCalled();
    expect(button()).toBeDisabled();
  });

  it('ignores presses while its action is running, and says it is busy', async () => {
    const onPress = jest.fn();
    await render(<Button label="Book courier" onPress={onPress} loading />);

    await fireEvent.press(button());

    expect(onPress).not.toHaveBeenCalled();
    expect(button()).toBeBusy();
  });

  it.each(['primary', 'secondary', 'quiet', 'danger', 'quietDanger'] as const)(
    'is easy to hit (%s)',
    async (variant) => {
      await render(<Button label="Book courier" onPress={jest.fn()} variant={variant} />);

      expect(button()).toHaveStyle({ minHeight: variant.startsWith('quiet') ? 44 : 52 });
    },
  );
});
