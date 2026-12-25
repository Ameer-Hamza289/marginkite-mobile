import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useToken } from '@/features/auth';
import { type Page, savingProblem } from '@/features/business';
import { apiError, useOneAtATime } from '@/shared/api';
import { whenText } from '@/shared/format';
import { Button, ButtonRow, Card, ErrorText, type Question, questions, Text } from '@/shared/ui';

import {
  ACTIVITY,
  type Approval,
  type Approvals as Asked,
  APPROVALS,
  type Automation,
  AUTOMATION,
  decide,
  type Decision,
  type Settings,
} from './api';
import { ApprovalsFailed } from './ApprovalsFailed';
import { type Couriers, newEffects } from './effects';
import { askedNow, automationNow } from './readFirst';
import { afterApproval, changesNow } from './requests';
import type { ApprovalsRead } from './useApprovals';
import { useCouriers } from './useCouriers';
import { changeText, recentApprovals, statusText } from './words';

type Decided = { id: string; decision: Decision };

const questionBefore = (
  decision: Decision,
  approval: Approval,
  settings: Settings,
  couriers: Couriers,
): Question => {
  const { by } = approval;
  const what = changesNow(settings, approval).map(changeText).join('\n');
  if (decision === 'approve') {
    // Approving can have real parcels booked, which "Off → On" does not tell.
    const effects = newEffects(settings, afterApproval(settings, approval), couriers);
    return {
      title: 'Approve this change?',
      text: [what, 'It applies right away.', effects].filter(Boolean).join('\n\n'),
      yes: 'Approve',
    };
  }
  return {
    title: 'Turn this change down?',
    text: `${what}\n\nNothing changes, and ${by} sees that it was not approved.`,
    yes: 'Turn down',
    destructive: true,
  };
};

/** The request as it stands now, which someone else may have decided meanwhile. */
function stillWaiting(now: Asked, id: string): Approval {
  const approval = now.approvals.find((one) => one.id === id);
  if (approval?.status === 'pending') return approval;
  throw apiError('refused', 'This was decided meanwhile, or replaced. Look above how it stands.');
}

type ListProps = { page: Page<Automation>; asked: Asked; approvals: ApprovalsRead };

/** Reads the settings and the approvals again, asks with what they are now, and sends the decision. */
function useDecide({ page: { data, store, readNow }, asked, approvals }: ListProps) {
  const token = useToken();
  const queryClient = useQueryClient();
  const couriers = useCouriers();
  const readBoth = async () => {
    const [service, now] = await Promise.all([readNow(), approvals.readNow()]);
    return service && { ...service, ...now };
  };
  return useOneAtATime(async ({ id, decision }: Decided) => {
    const now = await automationNow(readBoth, 'Nothing was decided');
    const approval = stillWaiting(now, id);
    const shown = asked.approvals.find((one) => one.id === id) ?? approval;
    const question = askedNow(
      questionBefore(decision, shown, data.settings, couriers),
      questionBefore(decision, approval, now.settings, couriers),
    );
    if (!(await questions.ask(question))) return;
    try {
      await decide(token, id, decision);
    } finally {
      // Also after a failure: someone else may have decided it, or it went through all the same.
      await Promise.all(
        [AUTOMATION, APPROVALS, ACTIVITY, 'follow-up-contacts'].map((read) =>
          queryClient.invalidateQueries({ queryKey: [read, store.id] }),
        ),
      );
    }
  });
}

type OneProps = {
  approval: Approval;
  settings: Settings;
  timezone: string;
  /** Left out for someone who may not decide. */
  onDecide?: (decision: Decision) => void;
  disabled: boolean;
  /** Which decision about it is on its way. */
  sending?: Decision;
};

function OneApproval({ approval, settings, timezone, onDecide, disabled, sending }: OneProps) {
  const { by, createdAt, status } = approval;
  return (
    <>
      <Text strong>{changesNow(settings, approval).map(changeText).join('\n')}</Text>
      <Text size="label" color="textMuted">
        {`${by}, ${whenText(timezone, createdAt, new Date())}`}
      </Text>
      {status === 'pending' && onDecide ? (
        <ButtonRow>
          <Button
            label="Approve"
            loading={sending === 'approve'}
            disabled={disabled}
            onPress={() => onDecide('approve')}
          />
          <Button
            label="Turn down"
            variant="secondary"
            loading={sending === 'reject'}
            disabled={disabled}
            onPress={() => onDecide('reject')}
          />
        </ButtonRow>
      ) : (
        <Text size="label" color={status === 'approved' ? 'brand' : 'textMuted'} strong>
          {statusText(approval)}
        </Text>
      )}
    </>
  );
}

/** The requests of the last days, and what has been decided about them. */
function ApprovalList(props: ListProps & { shown: Approval[] }) {
  const { page, asked, shown } = props;
  const { data, store, isOutdated, isReading } = page;
  const deciding = useDecide(props);
  const [last, setLast] = useState<Decided>();
  const ask = (approval: Approval, decision: Decision) => {
    const decided = { id: approval.id, decision };
    setLast(decided);
    deciding.run(decided);
  };
  return (
    <>
      <Text size="label" color="textMuted">
        {asked.canDecide
          ? 'What a store manager asked to change. Nothing changes until you approve it.'
          : 'What you asked to change. It applies once the owner or an admin approves it.'}
      </Text>
      {shown.map((approval) => (
        <OneApproval
          key={approval.id}
          approval={approval}
          settings={data.settings}
          timezone={store.timezone}
          sending={deciding.isPending && last?.id === approval.id ? last.decision : undefined}
          disabled={isOutdated || isReading || deciding.isPending}
          onDecide={asked.canDecide ? (decision) => ask(approval, decision) : undefined}
        />
      ))}
      <ErrorText
        message={savingProblem(deciding.error, 'Look above whether it is still waiting.')}
      />
    </>
  );
}

/** What store managers asked for, which an owner or admin decides. Says so when it cannot be read. */
export function Approvals({
  page,
  approvals,
}: {
  page: Page<Automation>;
  approvals: ApprovalsRead;
}) {
  const { data: asked, error } = approvals;
  const shown = asked ? recentApprovals(asked.approvals, new Date().getTime()) : [];
  if (!shown.length && !error) return null;
  return (
    <Card title="Approvals" icon="shield-checkmark-outline">
      {asked && shown.length ? (
        <ApprovalList page={page} asked={asked} approvals={approvals} shown={shown} />
      ) : null}
      {error ? <ApprovalsFailed approvals={approvals} /> : null}
    </Card>
  );
}
