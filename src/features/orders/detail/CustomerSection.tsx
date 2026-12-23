import type { ReactNode } from 'react';

import { Button, ButtonRow } from '@/shared/ui';

import { callUrl, openLink, whatsAppUrl } from './contact';
import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';

function Contact({ phone, country }: { phone: string; country?: string | null }) {
  const whatsApp = whatsAppUrl(phone, country);
  return (
    <ButtonRow>
      <Button
        label="Call"
        icon="call-outline"
        variant="secondary"
        onPress={() => openLink(callUrl(phone))}
      />
      {whatsApp ? (
        <Button
          label="WhatsApp"
          icon="logo-whatsapp"
          variant="secondary"
          onPress={() => openLink(whatsApp)}
        />
      ) : null}
    </ButtonRow>
  );
}

type Props = { address: OrderDetail['order']['address']; children?: ReactNode };

export function CustomerSection({ address, children }: Props) {
  const { name, phone, address1, address2, city, province, country } = address;
  const where = [address1, address2, city, province].filter(Boolean).join(', ');

  return (
    <Section title="Customer">
      <Line>{name || 'No name'}</Line>
      {phone ? <Line>{phone}</Line> : null}
      <Line tone="muted">{where || 'No address'}</Line>
      {phone ? <Contact phone={phone} country={country} /> : null}
      {children}
    </Section>
  );
}
