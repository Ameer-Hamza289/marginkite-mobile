import { render, screen } from '@testing-library/react-native';

import { Card, Text } from '@/shared/ui';

describe('Card', () => {
  it('shows its content', async () => {
    await render(
      <Card>
        <Text>Order #1121</Text>
      </Card>,
    );

    expect(screen.getByText('Order #1121')).toBeOnTheScreen();
  });

  it.each([undefined, 'danger', 'success', 'ink'] as const)(
    'announces its title as a header, and no picture (%s)',
    async (tone) => {
      await render(
        <Card title="Needs a look" tone={tone}>
          <Text>Address is short</Text>
        </Card>,
      );

      expect(screen.getByRole('header', { name: 'Needs a look' })).toBeOnTheScreen();
      expect(screen.getAllByText(/./)).toHaveLength(2);
    },
  );
});
