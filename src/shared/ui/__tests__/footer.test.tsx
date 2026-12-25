import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { Button, Footer, Text, WithFooter } from '@/shared/ui';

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
});
