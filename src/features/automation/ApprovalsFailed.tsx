import { Button, ErrorText, Text } from '@/shared/ui';

import type { ApprovalsRead } from './useApprovals';

/** Said where the changes waiting for approval belong when they could not be read, with a way to read them again. */
export function ApprovalsFailed({ approvals }: { approvals: ApprovalsRead }) {
  return (
    <>
      <Text strong>Could not load the changes waiting for approval</Text>
      <ErrorText message={approvals.error?.message} />
      <Button
        label="Try again"
        accessibilityLabel="Try again: changes waiting for approval"
        variant="secondary"
        loading={approvals.isFetching}
        onPress={() => void approvals.reload()}
      />
    </>
  );
}
