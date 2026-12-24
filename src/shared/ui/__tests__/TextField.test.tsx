import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from '@/shared/ui';

describe('TextField', () => {
  it('is found by its label and reports what is typed', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Phone" value="" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Phone'), '03001234567');

    expect(onChangeText).toHaveBeenCalledWith('03001234567');
  });

  it('shows what is wrong and reads it out with the field', async () => {
    await render(<TextField label="Phone" value="1" error="Enter a phone number" />);

    expect(screen.getByText('Enter a phone number')).toBeOnTheScreen();
    expect(screen.getByLabelText('Phone')).toHaveProp('accessibilityHint', 'Enter a phone number');
  });

  it('leaves scrolling to the page, also when a long text fills the screen', async () => {
    await render(<TextField label="Message" value="Hello" multiline />);

    expect(screen.getByLabelText('Message')).toHaveProp('scrollEnabled', false);
  });
});
