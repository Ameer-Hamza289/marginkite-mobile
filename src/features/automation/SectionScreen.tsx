import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentType } from 'react';

import { isManager } from '@/features/auth';
import { type Page, StoreFrame, StoreScroll } from '@/features/business';
import { BottomBar, Button, EmptyState, ErrorText, Text } from '@/shared/ui';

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

type SaveProps = Pick<
  ReturnType<typeof useSettingsForm>,
  'save' | 'isFilledIn' | 'isPending' | 'message'
> & {
  page: Page<Automation>;
};

/** The page's next step, kept under the thumb below the long settings. */
const SaveBar = ({ page, save, isFilledIn, isPending, message }: SaveProps) => (
  <BottomBar>
    <ErrorText message={message} />
    <Button
      label="Save"
      loading={isPending || (isFilledIn && page.isReading)}
      disabled={!isFilledIn || page.isOutdated || page.isReading}
      onPress={() => void save()}
    />
  </BottomBar>
);

function SettingsForm({ page, id }: { page: Page<Automation>; id: SectionId }) {
  const { form, ...saving } = useSettingsForm(page);
  const Content = contents[id];
  const mayChange = isManager(page.store.role);
  const approval = page.store.role === 'manager' ? NEEDS_APPROVAL[id] : undefined;
  const { settings, approvals } = page.data;
  const waiting = approval ? waitingChanges(settings, approvals).map(changeText) : [];
  return (
    <StoreScroll page={page} bar={mayChange ? <SaveBar page={page} {...saving} /> : null}>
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
      {mayChange ? null : <Text color="textMuted">{ONLY_MANAGERS}</Text>}
    </StoreScroll>
  );
}

/** For a link to a group that is not there, such as one from an older app. */
function NotFound({ page }: { page: Page<Automation> }) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/automation'));
  return (
    <StoreScroll page={page}>
      <EmptyState
        title="Page not found"
        message="This group of settings is not there. Choose one from the list."
        icon="options-outline"
        action={{ label: 'Back to automation', onPress: back }}
      />
    </StoreScroll>
  );
}

/** One group of the settings. */
export function SectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const found = sections.find(({ id }) => id === section);
  return (
    <StoreFrame title={found?.title ?? 'Settings'} parent="/automation" read={readAutomation}>
      {(page) => (found ? <SettingsForm page={page} id={found.id} /> : <NotFound page={page} />)}
    </StoreFrame>
  );
}
