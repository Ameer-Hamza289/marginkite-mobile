import { fireEvent, render, screen } from '@testing-library/react-native';

import { ChoiceList, Chip } from '@/shared/ui';

const couriers = [
  { id: 'postex', name: 'PostEx' },
  { id: 'tcs', name: 'TCS' },
];
const choice = (name: string) => screen.getByRole('button', { name });

describe('ChoiceList', () => {
  it('says which one is chosen, and passes on another', async () => {
    const onChoose = jest.fn();
    await render(<ChoiceList choices={couriers} chosen="postex" onChoose={onChoose} />);

    expect(choice('PostEx')).toBeSelected();
    expect(choice('TCS')).not.toBeSelected();
    await fireEvent.press(choice('TCS'));

    expect(onChoose).toHaveBeenCalledWith('tcs');
  });

  it('shows which choice is being made while that takes time', async () => {
    await render(<ChoiceList choices={couriers} chosen="postex" busy="tcs" onChoose={jest.fn()} />);

    expect(choice('TCS')).toBeBusy();
    expect(choice('PostEx')).not.toBeBusy();
  });

  it('adds the hint to the chosen one only', async () => {
    await render(
      <ChoiceList choices={couriers} chosen="tcs" chosenHint="open" onChoose={jest.fn()} />,
    );

    expect(choice('TCS, open')).toBeSelected();
    expect(choice('PostEx')).toBeOnTheScreen();
  });

  it('has rows at least 44 points tall', async () => {
    await render(<ChoiceList choices={couriers} chosen={undefined} onChoose={jest.fn()} />);

    expect(choice('PostEx')).toHaveStyle({ minHeight: 44 });
  });
});

describe('Chip', () => {
  it.each([true, false])('says whether it is selected (%s)', async (selected) => {
    const onPress = jest.fn();
    await render(<Chip label="To confirm" count={2} selected={selected} onPress={onPress} />);
    const chip = choice('To confirm: 2');

    expect(chip.props.accessibilityState).toMatchObject({ selected });
    expect(chip).toHaveStyle({ minHeight: 44 });
    await fireEvent.press(chip);

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
