import { money, percent, signedMoney } from '@/shared/format';
import { DetailRow } from '@/shared/ui';

import { isStopped } from '@/features/marketing';

import type { Table } from './api';

const ordersText = (count: number) => `${count} ${count === 1 ? 'order' : 'orders'}`;
const returnsText = (rate: number | null) => (rate === null ? null : `${percent(rate)} returned`);
const joined = (parts: (string | null)[]) => parts.filter(Boolean).join(' · ');
const toneOf = (amount: number) => (amount < 0 ? ('danger' as const) : undefined);

type Row = { title: string; details: string; value?: string; note?: string; tone?: 'danger' };

/** The rows of each kind in the same words, whatever the server calls their columns. */
function rowsOf(table: Table, currency: string): Row[] {
  const amount = (value: number) => ({ value: signedMoney(value, currency), tone: toneOf(value) });
  switch (table.kind) {
    case 'campaigns':
      return table.rows.map(({ name, status, spend, orders, profit, ...each }) => ({
        title: name,
        details: joined([
          isStopped(status) ? 'Paused' : null,
          `${money(spend, currency)} spent`,
          ordersText(orders),
          each.profitRoas == null ? null : `Profit ROAS ${each.profitRoas.toFixed(2)}×`,
          each.cpa == null ? null : `${money(each.cpa, currency)} in ads an order`,
          each.earns == null ? null : `an order earns ${signedMoney(each.earns, currency)}`,
        ]),
        ...amount(profit),
        note: profit < 0 ? 'Loss' : 'Profit',
      }));
    case 'products':
      return table.rows.map(({ title, orders, returnRate, earns }) => ({
        title,
        details: joined([ordersText(orders), returnsText(returnRate)]),
        ...amount(earns),
        note: 'an order, before ads',
      }));
    case 'cities':
      return table.rows.map(({ name, orders, returnRate }) => ({
        title: name,
        details: ordersText(orders),
        value: returnsText(returnRate) ?? undefined,
      }));
    case 'channels':
      return table.rows.map(({ label, orders, returnRate, profit, paid, spendKnown }) => ({
        title: label,
        details: joined([ordersText(orders), returnsText(returnRate)]),
        ...amount(profit),
        note: paid && !spendKnown ? 'Before ads' : 'Profit',
      }));
  }
}

export function AdviceTable({ table, currency }: { table: Table; currency: string }) {
  // Two campaigns can have the same name.
  return rowsOf(table, currency).map((row, index) => <DetailRow key={index} {...row} />);
}
