import { fireEvent, render, screen } from '@testing-library/react-native';

import { Stepper } from '@/shared/ui';

const actOn = (actionName: string) =>
  fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName } });

describe('a stepper', () => {
  it('can be moved by a screen reader, which hears the new value', async () => {
    const onLess = jest.fn();
    const onMore = jest.fn();
    await render(
      <Stepper
        label="Orders a month"
        value="100"
        onLess={onLess}
        onMore={onMore}
        canLess
        canMore
      />,
    );

    expect(screen.getByRole('adjustable', { name: 'Orders a month: 100' })).toBeOnTheScreen();
    await actOn('increment');
    await actOn('decrement');
    expect(onMore).toHaveBeenCalledTimes(1);
    expect(onLess).toHaveBeenCalledTimes(1);
  });

  it('cannot be pressed further than it goes', async () => {
    const onMore = jest.fn();
    await render(
      <Stepper
        label="Parcels delivered"
        value="100%"
        onLess={jest.fn()}
        onMore={onMore}
        canLess
        canMore={false}
      />,
    );

    expect(screen.getByRole('button', { name: 'Parcels delivered: more' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Parcels delivered: less' })).toBeEnabled();
    await actOn('increment');
    expect(onMore).not.toHaveBeenCalled();
  });
});
