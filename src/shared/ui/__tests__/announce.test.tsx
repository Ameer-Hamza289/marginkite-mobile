import { render, screen } from '@testing-library/react-native';
import { type ComponentRef, createRef } from 'react';
import { AccessibilityInfo, type TextInput } from 'react-native';

import { ErrorState, OfflineBanner, TextField } from '@/shared/ui';

// An "alert" role alone is not read out by TalkBack or VoiceOver, so the announcement itself is checked.
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

beforeEach(() => announce.mockClear());

describe('what a screen reader is told', () => {
  it.each([
    [
      'a failed load',
      <ErrorState key="e" message="No answer." onRetry={jest.fn()} />,
      'No answer.',
    ],
    ['going offline', <OfflineBanner key="o" />, 'Offline.'],
    ['a field error', <TextField key="f" label="Phone" error="Enter a phone" />, 'Enter a phone'],
  ])('reads out %s', async (_case, element, text) => {
    await render(element);

    expect(announce).toHaveBeenCalledWith(text);
  });

  it('stays quiet when a field has no error, and speaks when one appears', async () => {
    await render(<TextField label="Phone" />);
    expect(announce).not.toHaveBeenCalled();

    await screen.rerender(<TextField label="Phone" error="Enter a phone" />);

    expect(announce).toHaveBeenCalledTimes(1);
  });
});

describe('TextField', () => {
  it('can be focused by the form that holds it', async () => {
    const ref = createRef<ComponentRef<typeof TextInput>>();

    await render(<TextField label="Phone" ref={ref} />);

    expect(ref.current).not.toBeNull();
  });

  it('looks switched off when it cannot be edited', async () => {
    await render(<TextField label="Phone" editable={false} />);

    expect(screen.getByLabelText('Phone').parent).toHaveStyle({ opacity: 0.5 });
  });
});
