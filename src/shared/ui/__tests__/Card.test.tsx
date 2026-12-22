import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Card } from '@/shared/ui';

describe('Card', () => {
  it('shows its content', async () => {
    await render(
      <Card>
        <Text>Order #1121</Text>
      </Card>,
    );

    expect(screen.getByText('Order #1121')).toBeOnTheScreen();
  });
});
