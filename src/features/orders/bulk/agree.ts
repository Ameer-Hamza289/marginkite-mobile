import { questions } from '@/shared/ui';

import type { Outcome } from '../detail/actions/outcome';
import { warningsOf } from '../rules';
import type { Chosen } from './run';
import { countOf, type Task } from './tasks';

type LastOutcome = (id: string) => Outcome | null;

/** The orders with something to look at first, a change that still has to be checked included. */
function lookAtFirst(orders: Chosen[], lastOutcome: LastOutcome) {
  const warned = orders.flatMap(({ id, name, row }) => {
    const last = lastOutcome(id);
    const toCheck = last?.result === 'check' ? [`check the last change: ${last.text}`] : [];
    const warnings = [...warningsOf(row), ...toCheck];
    return warnings.length ? [`${name}: ${warnings.join(', ')}`] : [];
  });
  return warned.length ? `Look at these first:\n${warned.join('\n')}` : null;
}

/** Tells everything the task does and to which orders, and asks whether to go on. */
export async function isAgreed(
  task: Task,
  orders: Chosen[],
  token: string,
  lastOutcome: LastOutcome,
) {
  const isUnconfirmed = task.isBooking && orders.some(({ row }) => row.stage === 'to_confirm');
  const text = [
    orders.map(({ name }) => name).join(', '),
    isUnconfirmed ? 'The customers have not confirmed these orders yet.' : null,
    task.about,
    lookAtFirst(orders, lastOutcome),
    await task.warning(token),
  ];
  return questions.ask({
    title: `${task.verb} ${countOf(orders.length)}?`,
    text: text.filter(Boolean).join('\n\n'),
    yes: `${task.verb} ${orders.length}`,
  });
}
