import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Keyboard, ScrollView } from 'react-native';

import { Button, Footer, Text, WithFooter } from '@/shared/ui';

/** Lets a test say that the keyboard came up or went down. */
function fakeKeyboard() {
  const listeners = new Map<string, () => void>();
  jest.spyOn(Keyboard, 'addListener').mockImplementation((event, listener) => {
    listeners.set(event, listener as () => void);
    return { remove: () => listeners.delete(event) } as ReturnType<typeof Keyboard.addListener>;
  });
  const fire = (name: string) => () =>
    [...listeners].forEach(([event, listener]) => event.endsWith(name) && listener());
  return { show: fire('Show'), hide: fire('Hide') };
}

/** A form deep in a page, whose next step changes with what is done in it. */
function Form() {
  const [presses, setPresses] = useState(0);
  return (
    <>
      <Text>The form</Text>
      <Footer>
        <Button label={`Pressed ${presses}`} onPress={() => setPresses(presses + 1)} />
      </Footer>
    </>
  );
}

function Page({ hasForm }: { hasForm: boolean }) {
  return (
    <WithFooter>
      <ScrollView testID="page">{hasForm ? <Form /> : <Text>Nothing</Text>}</ScrollView>
    </WithFooter>
  );
}

describe('the footer of a form', () => {
  it('is shown below the page, out of what scrolls, and keeps up with the form', async () => {
    await render(<Page hasForm />);

    await fireEvent.press(screen.getByRole('button', { name: 'Pressed 0' }));

    expect(screen.getByRole('button', { name: 'Pressed 1' })).toBeOnTheScreen();
    expect(screen.getByTestId('page')).not.toContainElement(screen.getByRole('button'));
  });

  it('goes with its form', async () => {
    await render(<Page hasForm />);

    await screen.rerender(<Page hasForm={false} />);

    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('stays in place where the page leaves no room for it', async () => {
    await render(
      <ScrollView testID="page">
        <Form />
      </ScrollView>,
    );

    expect(screen.getByTestId('page')).toContainElement(screen.getByRole('button'));
  });

  it('steps aside while typing when the page asks, and comes back after', async () => {
    const keyboard = fakeKeyboard();
    await render(
      <WithFooter hideWhileTyping>
        <Form />
      </WithFooter>,
    );

    await act(keyboard.show);
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();

    await act(keyboard.hide);
    expect(screen.getByRole('button', { name: 'Pressed 0' })).toBeOnTheScreen();
    jest.restoreAllMocks();
  });

  it('stays while typing otherwise, where its step must stay in reach', async () => {
    const keyboard = fakeKeyboard();
    await render(<Page hasForm />);

    await act(keyboard.show);

    expect(screen.getByRole('button', { name: 'Pressed 0' })).toBeOnTheScreen();
    jest.restoreAllMocks();
  });
});
