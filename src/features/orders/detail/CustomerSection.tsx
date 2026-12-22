import { Linking } from 'react-native';

import { Button } from '@/shared/ui';

import { callUrl, whatsAppUrl } from './contact';
import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';

function Contact({ phone }: { phone: string }) {
  const whatsApp = whatsAppUrl(phone);
  return (
    <>
      <Button
        label="Call"
        variant="secondary"
        onPress={() => void Linking.openURL(callUrl(phone))}
      />
      {whatsApp ? (
        <Button
          label="WhatsApp"
          variant="secondary"
          onPress={() => void Linking.openURL(whatsApp)}
        />
      ) : null}
    </>
  );
}

export function CustomerSection({ address }: { address: OrderDetail['order']['address'] }) {
  const { name, phone, address1, address2, city, province } = address;
  const where = [address1, address2, city, province].filter(Boolean).join(', ');

  return (
    <Section title="Customer">
      <Line>{name || 'No name'}</Line>
      {phone ? <Line>{phone}</Line> : null}
      <Line tone="muted">{where || 'No address'}</Line>
      {phone ? <Contact phone={phone} /> : null}
    </Section>
  );
}
