import { Card, ChoiceList, Text } from '@/shared/ui';

import type { Automation } from './api';
import { Toggle, Typed } from './Controls';
import { PickupAddress } from './PickupAddress';
import { useCouriers } from './useCouriers';
import type { Form } from './useSettingsForm';

export type SectionProps = {
  form: Form;
  data: Automation;
  storeId: string;
  /** The store's own, which amounts are typed in. */
  currency: string;
};

export const BookingSection = ({ form }: SectionProps) => (
  <>
    <Card title="Booking" icon="flash-outline">
      <Toggle
        form={form}
        name="autoBook"
        label="Book confirmed orders"
        details="Books orders with the tag below, or with any other tag that says confirmed. Tags such as unconfirmed are left alone."
      />
      <Toggle
        form={form}
        name="riskHold"
        label="Hold risky orders for a call"
        details="An order that is likely to come back is tagged call-first instead of booked. Call, then book it, or take the tag off."
      />
      <Typed form={form} name="confirmTag" label="Tag of a confirmed order" autoCapitalize="none" />
      <Typed
        form={form}
        name="autoIntervalMinutes"
        label="Minutes between checks"
        keyboardType="number-pad"
      />
      <Typed
        form={form}
        name="lookbackDays"
        label="How many days back to look"
        keyboardType="number-pad"
      />
    </Card>
    <Card title="Fulfilling" icon="checkmark-done-outline">
      <Toggle
        form={form}
        name="autoFulfillExternal"
        label="Fulfil bookings made in courier apps"
        details="Orders booked in a courier's own app get fulfilled in Shopify with their tracking number."
      />
      <Toggle
        form={form}
        name="notifyCustomer"
        label="Tell the customer"
        details="Shopify sends the shipping message with the tracking link."
      />
    </Card>
  </>
);

const EXAMPLE = '22666930000101';
const kinds = ['Normal', 'Reversed', 'Replacement'].map((name) => ({ id: name, name }));

export function ParcelSection({ form, storeId }: SectionProps) {
  const hasPostEx = useCouriers().some(({ id }) => id === 'postex');
  const { trackingUrlTemplate, orderType } = form.fields;
  return (
    <>
      <Card title="Every parcel" icon="cube-outline">
        <Typed
          form={form}
          name="defaultWeightKg"
          label="Usual weight in kg"
          keyboardType="decimal-pad"
        />
        <Typed
          form={form}
          name="transactionNotes"
          label="Note for the rider (optional)"
          placeholder="Call before delivery"
        />
        <Text strong>Kind of parcel</Text>
        <ChoiceList
          choices={kinds}
          chosen={orderType}
          onChoose={(kind) => form.onChange({ orderType: kind })}
        />
      </Card>
      {hasPostEx ? <PickupAddress form={form} storeId={storeId} /> : null}
      <Card title="Tracking link" icon="link-outline">
        <Typed
          form={form}
          name="trackingUrlTemplate"
          label="Link, with {tracking} for the number"
          keyboardType="url"
          autoCapitalize="none"
        />
        {trackingUrlTemplate.includes('{tracking}') ? (
          <Text size="label" color="textMuted">
            {`For example ${trackingUrlTemplate.replace('{tracking}', EXAMPLE)}`}
          </Text>
        ) : null}
      </Card>
    </>
  );
}

export const ContactSection = ({ form, data: { contactDefaults: usual } }: SectionProps) => (
  <>
    <Card title="PostEx support" icon="chatbubble-outline">
      <Typed
        form={form}
        name="postexWhatsapp"
        label="WhatsApp number"
        placeholder="03xxxxxxxxx"
        keyboardType="phone-pad"
      />
      <Typed
        form={form}
        name="postexEmail"
        label="Email"
        placeholder="name@postex.pk"
        keyboardType="email-address"
        autoCapitalize="none"
      />
    </Card>
    <Card title="Signed by" icon="person-outline">
      <Text size="label" color="textMuted">
        Below every follow-up. What you leave empty is taken from your store, as shown.
      </Text>
      <Typed form={form} name="senderName" label="Name" placeholder={usual.name ?? ''} />
      <Typed
        form={form}
        name="senderEmail"
        label="Your email"
        placeholder={usual.email ?? ''}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Typed
        form={form}
        name="senderPhone"
        label="Phone"
        placeholder={usual.phone ?? ''}
        keyboardType="phone-pad"
      />
    </Card>
  </>
);

export const MoneySection = ({ form }: SectionProps) => (
  <Card title="Checking the couriers" icon="cash-outline">
    <Typed
      form={form}
      name="codLateDays"
      label="Days after delivery until cash is late"
      keyboardType="number-pad"
    />
    <Typed
      form={form}
      name="codTaxPercent"
      label="Income tax the couriers hold back, in percent"
      placeholder="As usual in your country"
      keyboardType="decimal-pad"
    />
  </Card>
);
