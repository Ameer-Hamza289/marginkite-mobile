import { useLocalSearchParams } from 'expo-router';
import type { ComponentType } from 'react';

import { isManager } from '@/features/auth';
import { type Page, StorePage } from '@/features/business';
import { Button, EmptyState, ErrorText, Text } from '@/shared/ui';

import { type Automation, readAutomation } from './api';
import { CourierSection } from './CourierSection';
import { type SectionId, sections } from './sections';
import {
  BookingSection,
  ContactSection,
  MoneySection,
  ParcelSection,
  type SectionProps,
} from './SettingsSections';
import { waitingChanges } from './requests';
import { useSettingsForm } from './useSettingsForm';
import { changeText, ONLY_MANAGERS } from './words';

const contents: Record<SectionId, ComponentType<SectionProps>> = {
  booking: BookingSection,
  couriers: CourierSection,
  parcels: ParcelSection,
  contacts: ContactSection,
  money: MoneySection,
};

const NEEDS_APPROVAL: Partial<Record<SectionId, string>> = {
  booking: 'The owner or an admin has to approve the switches for booking, holding and fulfilling.',
  contacts: 'The owner or an admin has to approve changes here.',
};

function SettingsForm({ page, id }: { page: Page<Automation>; id: SectionId }) {
  const { form, save, isFilledIn, isPending, message } = useSettingsForm(page);
  const Content = contents[id];
  const approval = page.store.role === 'manager' ? NEEDS_APPROVAL[id] : undefined;
  const { settings, approvals } = page.data;
  const waiting = approval ? waitingChanges(settings, approvals).map(changeText) : [];
  return (
    <>
      <Content
        form={form}
        data={page.data}
        storeId={page.store.id}
        currency={page.store.currency}
      />
      {approval ? <Text color="textMuted">{approval}</Text> : null}
      {waiting.length ? (
        <Text color="textMuted">{`Already waiting for approval:\n${waiting.join('\n')}`}</Text>
      ) : null}
      <ErrorText message={message} />
      {isManager(page.store.role) ? (
        <Button
          label="Save"
          loading={isPending || (isFilledIn && page.isReading)}
          disabled={!isFilledIn || page.isOutdated || page.isReading}
          onPress={() => void save()}
        />
      ) : (
        <Text color="textMuted">{ONLY_MANAGERS}</Text>
      )}
    </>
  );
}

/** One group of the settings. */
export function SectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const found = sections.find(({ id }) => id === section);
  return (
    <StorePage title={found?.title ?? 'Settings'} parent="/automation" read={readAutomation}>
      {(page) =>
        found ? (
          <SettingsForm page={page} id={found.id} />
        ) : (
          <EmptyState title="Page not found" message="Go back and choose from the list." />
        )
      }
    </StorePage>
  );
}
