import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { openLink } from '@/shared/links';
import { Avatar, Button, ButtonRow, Text } from '@/shared/ui';

import { callUrl, whatsAppUrl } from './contact';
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
        onPress={() => void openLink(callUrl(phone))}
      />
      {whatsApp ? (
        <Button
          label="WhatsApp"
          icon="logo-whatsapp"
          variant="secondary"
          onPress={() => void openLink(whatsApp)}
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
    <Section title="Customer" icon="person-outline">
      <View style={styles.person}>
        <Avatar name={name || '?'} />
        <View style={styles.words}>
          <Text strong>{name || 'No name'}</Text>
          {phone ? <Line>{phone}</Line> : null}
        </View>
      </View>
      <Line tone="muted">{where || 'No address'}</Line>
      {phone ? <Contact phone={phone} country={country} /> : null}
      {children}
    </Section>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
});
