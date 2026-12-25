import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentType } from 'react';

import { isManager } from '@/features/auth';
import { type Page, StoreFrame, StoreScroll } from '@/features/business';
import { BottomBar, Button, ButtonRow, EmptyState, ErrorText, Text } from '@/shared/ui';

import { type Automation, readAutomation } from './api';
import { ApprovalsFailed } from './ApprovalsFailed';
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
import { type ApprovalsRead, useApprovals } from './useApprovals';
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
  'save' | 'isFilledIn' | 'isPending' | 'message' | 'readApprovals' | 'isReadingApprovals'
> & {
  page: Page<Automation>;
};

/** The page's next step, kept under the thumb below the long settings. */
const SaveBar = ({ page, save, isFilledIn, isPending, message, ...approvals }: SaveProps) => (
  <BottomBar>
    <ErrorText message={message} />
    <ButtonRow>
      {approvals.readApprovals ? (
        <Button
          label="Try again"
          variant="secondary"
          loading={approvals.isReadingApprovals}
          onPress={() => void approvals.readApprovals?.()}
        />
      ) : null}
      <Button
        label="Save"
        loading={isPending || (isFilledIn && page.isReading)}
        disabled={!isFilledIn || page.isOutdated || page.isReading}
        onPress={() => void save()}
      />
    </ButtonRow>
  </BottomBar>
);

/** What a store manager already asked for here, or that it could not be read. */
function StillWaiting({ page, approvals }: { page: Page<Automation>; approvals: ApprovalsRead }) {
  if (approvals.error) return <ApprovalsFailed approvals={approvals} />;
  const waiting = waitingChanges(page.data.settings, approvals.data?.approvals ?? []);
  if (!waiting.length) return null;
  const lines = waiting.map(changeText).join('\n');
  return <Text color="textMuted">{`Already waiting for approval:\n${lines}`}</Text>;
}

function SettingsForm({ page, id }: { page: Page<Automation>; id: SectionId }) {
  const approvals = useApprovals(page.store);
  const { form, ...saving } = useSettingsForm(page, approvals);
  const Content = contents[id];
  const mayChange = isManager(page.store.role);
  const approval = page.store.role === 'manager' ? NEEDS_APPROVAL[id] : undefined;
  return (
    <StoreScroll page={page} bar={mayChange ? <SaveBar page={page} {...saving} /> : null}>
      <Content
        form={form}
        data={page.data}
        storeId={page.store.id}
        currency={page.store.currency}
      />
      {approval ? <Text color="textMuted">{approval}</Text> : null}
      {approval ? <StillWaiting page={page} approvals={approvals} /> : null}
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
