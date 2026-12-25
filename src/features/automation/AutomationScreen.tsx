import { useRouter } from 'expo-router';

import { type Page, StorePage } from '@/features/business';
import { Button, Card, DetailRow } from '@/shared/ui';

import { type Automation, readAutomation } from './api';
import { Approvals } from './Approvals';
import { sections, summaryOf } from './sections';
import { Status } from './Status';
import { useApprovals } from './useApprovals';
import { useCouriers } from './useCouriers';

function Settings({ settings }: Automation) {
  const router = useRouter();
  // With one courier there is nothing to choose.
  const hasChoice = useCouriers().length > 1;
  return (
    <Card title="Settings" icon="options-outline">
      {sections
        .filter(({ id }) => id !== 'couriers' || hasChoice)
        .map(({ id, title }) => (
          <DetailRow
            key={id}
            title={title}
            details={summaryOf[id](settings)}
            onPress={() =>
              router.push({ pathname: '/automation/[section]', params: { section: id } })
            }
          />
        ))}
    </Card>
  );
}

function Overview(page: Page<Automation>) {
  const router = useRouter();
  const approvals = useApprovals(page.store);
  return (
    <>
      <Status {...page} />
      <Approvals page={page} approvals={approvals} />
      <Settings {...page.data} />
      <Button
        label="Activity"
        variant="quiet"
        onPress={() => router.push('/automation/activity')}
      />
    </>
  );
}

/** What MarginKite does by itself, and how. */
export function AutomationScreen() {
  return (
    <StorePage title="Automation" parent="/business" read={readAutomation}>
      {(page) => <Overview {...page} />}
    </StorePage>
  );
}
