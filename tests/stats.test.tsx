import { HttpResponse } from 'msw';
import { AccessibilityInfo } from 'react-native';

import { act, fireEvent, openApp, screen } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, quietBusiness, server } from './support/server';

const figures = {
  orders: 10,
  cancelled: 1,
  revenue: 40_000,
  aov: 4000,
  delivered: 6,
  returned: 2,
  pending: 2,
  returnRate: 0.25,
  spend: 5000,
  adsLive: true,
  profit: 8000 as number | null,
  poas: 2.6,
};
const channel = { paid: false, spendKnown: false, orders: 4, returnRate: null, spend: null };
const ads = {
  key: 'meta_ads',
  label: 'Meta Ads',
  paid: true,
  spendKnown: true,
  orders: 6,
  revenue: 24_000,
  returnRate: 0.5,
  spend: 5000,
  profit: -1200,
};
const period = {
  ...figures,
  generatedAt: '2026-01-15T09:00:00Z',
  series: [
    { label: '2026-01-14', revenue: 10_000, orders: 3 },
    { label: '2026-01-15', revenue: 30_000, orders: 7 },
  ],
  products: [{ title: 'Pearl Ring', qty: 5, revenue: 12_500 }],
  cities: [{ name: 'Lahore', orders: 4, returnRate: 0.5 }],
  channels: [
    ads,
    { ...channel, key: 'direct', label: 'Direct', revenue: 16_000, profit: 9200 },
    { ...channel, key: 'google_ads', label: 'Google Ads', paid: true, revenue: 1, profit: 500 },
  ],
};
const earlier = {
  ...period,
  revenue: 50_000,
  orders: 10,
  returnRate: 0.2,
  profit: 4000,
  products: [{ title: 'Pearl Ring', qty: 4, revenue: 10_000 }],
};
type Reply =
  | (Partial<typeof period> & {
      countedFrom?: string;
      couriersLive?: boolean;
      couriersSilent?: string[];
    })
  | { hidden: true; orderHistoryFrom: string };

/** Answers for the period that is looked at, and for the one it is held against. */
function answer(now: Reply = {}, before: Reply = {}) {
  const asked: string[] = [];
  server.use(
    get('/api/stats/period', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const isNow = asked.length % 2 === 0;
      asked.push(`${query.get('from')} ${query.get('to')}`);
      const [whole, changes] = isNow ? [period, now] : [earlier, before];
      return HttpResponse.json('hidden' in changes ? changes : { ...whole, ...changes });
    }),
  );
  return asked;
}

const month = (name: string, changes: object = {}) => ({
  month: name,
  partial: false,
  ...figures,
  ...changes,
});
function answerMonths(months: object[], orderHistoryFrom: string | null = null) {
  const asked: (string | null)[] = [];
  server.use(
    get('/api/monthly', ({ request }) => {
      asked.push(new URL(request.url).searchParams.get('months'));
      return HttpResponse.json({ months, orderHistoryFrom });
    }),
  );
  return asked;
}

async function open(path: string) {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});

describe('the months', () => {
  it('show how this one is going, and lead to each', async () => {
    server.use(...quietBusiness);
    answer();
    answerMonths([month('2025-12', { revenue: 90_000 }), month('2026-01', { partial: true })]);
    await open('/business');
    await press('Stats');

    expect(await screen.findByText('January 2026 so far')).toBeOnTheScreen();
    expect(
      screen.getByText('On the way to Rs 82,667. December 2025 was Rs 90,000.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Profit, expected: Rs 8,000')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Sales by month. Best month: December 2025/)).toBeOnTheScreen();

    await press('December 2025, 10 orders · returns 25%, Rs 90,000, Profit Rs 8,000');
    expect(await screen.findByText('Dec 1 – Dec 31, 2025')).toBeOnTheScreen();
  });

  it('promise nothing from the first days of a month', async () => {
    jest.setSystemTime(new Date('2026-01-03T09:00:00Z'));
    answerMonths([month('2026-01', { partial: true })]);
    await open('/stats');
    expect(await screen.findByText('January 2026 so far')).toBeOnTheScreen();
    expect(screen.queryByText(/On the way to/)).not.toBeOnTheScreen();
  });

  it('say which ones are missing and why', async () => {
    answerMonths(
      [
        { month: '2025-10', partial: false, hidden: true },
        { month: '2025-11', partial: false, error: 'Shopify said 503' },
        month('2025-12', { countedFrom: '2025-12-10', profit: -500 }),
      ],
      '2025-12-10',
    );
    await open('/stats');
    expect(await screen.findByLabelText('October 2025, Not shared by Shopify')).toBeOnTheScreen();
    expect(screen.getByLabelText('November 2025, Not counted: Shopify said 503')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^December 2025, .* part of the month, Rs 40,000, Profit −Rs 500$/),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(/only the last 60 days of orders, from Dec 10, 2025/),
    ).toBeOnTheScreen();
  });

  it('can go back a year at once, without reading again', async () => {
    const names = Array.from({ length: 12 }, (_, index) =>
      new Date(Date.UTC(2025, 1 + index, 1)).toISOString().slice(0, 7),
    );
    const asked = answerMonths(names.map((name) => month(name, { partial: name === '2026-01' })));
    await open('/stats');
    expect(await screen.findByLabelText(/^August 2025, /)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^July 2025, /)).not.toBeOnTheScreen();

    await press('12 months');
    expect(await button('12 months')).toBeSelected();
    expect(screen.getByLabelText(/^February 2025, /)).toBeOnTheScreen();
    expect(screen.getByText('January 2026 so far')).toBeOnTheScreen();
    expect(asked).toEqual(['12']);
  });

  it('say for which of them a courier did not answer', async () => {
    answerMonths([
      month('2025-12', { couriersLive: false }),
      month('2026-01', { partial: true, adsLive: false }),
    ]);
    await open('/stats');
    expect(await screen.findByText(/^December 2025: No courier answered/)).toBeOnTheScreen();
    expect(screen.getByText(/^January 2026: Meta Ads is not connected/)).toBeOnTheScreen();
  });

  it('does not take off ad spend that nobody knows', async () => {
    answerMonths([month('2026-01', { partial: true, adsLive: false })]);
    await open('/stats');
    // The server took 5,000 off that is not the store's own.
    expect(
      await screen.findByLabelText('Profit before ads, expected: Rs 13,000'),
    ).toBeOnTheScreen();
  });
});

describe('two periods', () => {
  it('stand next to each other, with what became better and worse', async () => {
    const asked = answer();
    await open('/stats/week');

    expect(
      await screen.findByLabelText('Sales, Last week: Rs 50,000, Rs 40,000, −20%'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Orders, Last week: 10, 10, Same')).toBeOnTheScreen();
    expect(screen.getByLabelText('Profit, Last week: Rs 4,000, Rs 8,000, +100%')).toBeOnTheScreen();
    expect(screen.getByLabelText('Return rate, Last week: 20%, 25%, +5 points')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Meta Ads, 6 orders · 50% returned, Rs 24,000, Profit −Rs 1,200'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Google Ads, 4 orders, Rs 1, Before ads Rs 500'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Pearl Ring, 5 sold · Last week: Rs 10,000, Rs 12,500, +25%'),
    ).toBeOnTheScreen();
    expect(asked).toEqual(['2026-01-12 2026-01-15', '2026-01-05 2026-01-08']);
  });

  it('tell the bars of the two periods apart by their shape, with the total of each', async () => {
    const before = [{ label: '2026-01-05', revenue: 5000, orders: 1 }];
    answer({}, { series: [...before, { label: '2026-01-06', revenue: 2000, orders: 1 }] });
    await open('/stats/week');
    const summary =
      'Best day: Rs 30,000. Narrow bars: This week, Rs 40,000 in all. Wide bars behind: Last week, Rs 7,000 in all.';
    expect(await screen.findByLabelText(`Sales by day. ${summary}`)).toBeOnTheScreen();
    expect(screen.queryByText(/Green|Grey/)).not.toBeOnTheScreen();
  });

  it('hold today against yesterday up to the same time', async () => {
    const hours = Array.from({ length: 24 }, (_, hour) => ({
      label: `${String(hour).padStart(2, '0')}:00`,
      revenue: 1000,
      orders: 1,
    }));
    // 2 in the afternoon in Karachi.
    answer({ series: hours, revenue: 21_000 }, { series: hours });
    await open('/stats/today');

    expect(
      await screen.findByLabelText('Sales, Yesterday by 2:00 PM: Rs 14,000, Rs 21,000, +50%'),
    ).toBeOnTheScreen();
    // The rest of yesterday cannot be cut at a time, so nothing is said of the change.
    expect(screen.getByLabelText('Delivered, All of yesterday: 6, 6')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Sales by hour\. Best hour: Rs 1,000/)).toBeOnTheScreen();
  });

  it('read the hour of yesterday from its label, when hours without orders are left out', async () => {
    const hour = (label: string) => ({ label, revenue: 1000, orders: 1 });
    // Yesterday sold at 1 AM, 1 PM and 6 PM only: by 2 PM, the first two count.
    const yesterday = ['01:00', '13:00', '18:00'].map(hour);
    answer({ series: [hour('10:00')], revenue: 3000 }, { series: yesterday });
    await open('/stats/today');

    expect(
      await screen.findByLabelText('Sales, Yesterday by 2:00 PM: Rs 2,000, Rs 3,000, +50%'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Orders, Yesterday by 2:00 PM: 2, 10, +400%')).toBeOnTheScreen();
  });

  it('can hold a month against the year before', async () => {
    const asked = answer();
    await open('/stats/2025-12');
    await press('A year earlier');
    expect(await button('A year earlier')).toBeSelected();
    expect(await screen.findByLabelText(/^Sales, December 2024/)).toBeOnTheScreen();
    expect(asked).toEqual([
      '2025-12-01 2025-12-31',
      '2025-11-01 2025-11-30',
      '2025-12-01 2025-12-31',
      '2024-12-01 2024-12-31',
    ]);
  });

  describe('while another month is read', () => {
    /** Answers for December 2024 by `reply`, and the rest as usual. */
    function answerLastYear(reply: () => Promise<Response> | Response) {
      answer();
      server.use(
        get('/api/stats/period', ({ request }) =>
          new URL(request.url).searchParams.get('from') === '2024-12-01' ? reply() : undefined,
        ),
      );
    }

    it('keep the last figures, under their own names', async () => {
      let release = () => {};
      const gate = new Promise<void>((resolve) => (release = resolve));
      answerLastYear(async () => {
        await gate;
        return HttpResponse.json({ ...earlier, revenue: 20_000 });
      });
      await open('/stats/2025-12');
      expect(await screen.findByLabelText(/^Sales, November 2025/)).toBeOnTheScreen();

      await press('A year earlier');
      expect(await button('A year earlier')).toBeSelected();
      expect(
        screen.getByText('Reading Dec 1 – Dec 31, 2025 and Dec 1 – Dec 31, 2024…'),
      ).toBeOnTheScreen();
      expect(
        screen.getByLabelText('Sales, November 2025: Rs 50,000, Rs 40,000, −20%'),
      ).toBeOnTheScreen();

      await act(async () => release());
      expect(await screen.findByLabelText(/^Sales, December 2024: Rs 20,000/)).toBeOnTheScreen();
      expect(screen.queryByText(/^Reading/)).not.toBeOnTheScreen();
    });

    it('can go back to the month before when the read fails', async () => {
      answerLastYear(() => HttpResponse.json({ error: 'Shopify said 400' }, { status: 400 }));
      await open('/stats/2025-12');
      expect(await screen.findByLabelText(/^Sales, November 2025/)).toBeOnTheScreen();

      await press('A year earlier');
      expect(await screen.findByText('Shopify said 400')).toBeOnTheScreen();
      await press('The month before');
      expect(await screen.findByLabelText(/^Sales, November 2025/)).toBeOnTheScreen();
    });
  });

  it('draw long periods by the week', async () => {
    const days = Array.from({ length: 70 }, (_, index) => ({
      label: new Date(Date.UTC(2025, 10, 1 + index)).toISOString().slice(0, 10),
      revenue: 100,
      orders: 1,
    }));
    answer({ series: days }, { series: days });
    await open('/stats/year');
    expect(await screen.findByLabelText(/^Sales by week\. Best week: Rs 700/)).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^bar-/, { includeHiddenElements: true })).toHaveLength(10);
  });

  it.each([
    [
      'has no orders',
      { orders: 0, cancelled: 0, spend: 0 },
      /no orders to compare with: Last week/,
    ],
    [
      'is not shared by Shopify',
      { hidden: true as const, orderHistoryFrom: '2026-01-10' },
      /^Last week cannot be counted\./,
    ],
  ])('say so when the other one %s', async (_, before, note) => {
    answer({}, before);
    await open('/stats/week');
    expect(await screen.findByLabelText('Sales, Rs 40,000')).toBeOnTheScreen();
    expect(screen.getByText(note)).toBeOnTheScreen();
  });

  it('say of no change when one is not counted in full', async () => {
    answer({}, { countedFrom: '2026-01-07' });
    await open('/stats/week');
    expect(
      await screen.findByLabelText('Sales, Last week: Rs 50,000, Rs 40,000'),
    ).toBeOnTheScreen();
    expect(screen.getByText(/Last week is not counted in full/)).toBeOnTheScreen();
  });

  it('cannot be shown when Shopify does not share the first', async () => {
    answer({ hidden: true, orderHistoryFrom: '2026-01-10' });
    await open('/stats/2025-10');
    expect(await screen.findByText('These days cannot be counted')).toBeOnTheScreen();
  });

  it.each([
    [{ adsLive: false }, /ad spend is missing/, 'Profit before ads'],
    [{ couriersLive: false }, /No courier answered/, 'Profit'],
    [{ couriersSilent: ['TCS', 'Leopards'] }, /TCS and Leopards did not answer/, 'Profit'],
  ])('say what did not answer: %j', async (changes, note, profit) => {
    answer(changes, changes);
    await open('/stats/week');
    expect(await screen.findByText(note)).toBeOnTheScreen();
    expect(screen.getByLabelText(new RegExp(`^${profit}, `))).toBeOnTheScreen();
    if ('couriersLive' in changes) {
      expect(screen.getByLabelText('Return rate, Not known')).toBeOnTheScreen();
    }
    if ('adsLive' in changes) {
      expect(screen.queryByLabelText(/^Ad spend/)).not.toBeOnTheScreen();
      expect(screen.getByLabelText(/^Meta Ads, .* Before ads Rs 3,800$/)).toBeOnTheScreen();
    }
  });

  it('are not held against each other by a source that answered only once', async () => {
    answer({}, { adsLive: false, couriersSilent: ['TCS'] });
    await open('/stats/week');
    // What the ads and TCS would change is not known for last week.
    expect(await screen.findByLabelText('Profit, Rs 8,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ad spend, Rs 5,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Delivered, 6')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Sales, Last week: .* −20%$/)).toBeOnTheScreen();
    expect(screen.getByText(/^Last week: Meta Ads is not connected/)).toBeOnTheScreen();
    expect(screen.getByText(/^Last week: TCS did not answer/)).toBeOnTheScreen();
  });

  it('go on with the new day at midnight', async () => {
    // Just before midnight in Karachi.
    jest.setSystemTime(new Date('2026-01-15T18:58:30Z'));
    const asked = answer();
    await open('/stats/today');
    expect(await screen.findByText('Jan 15, 2026')).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(3 * 60_000));
    expect(await screen.findByText('Jan 16, 2026')).toBeOnTheScreen();
    expect(asked.slice(-2)).toEqual(['2026-01-16 2026-01-16', '2026-01-15 2026-01-15']);
  });

  it('do not draw an hour over a day', async () => {
    const hours = ['00:00', '01:00'].map((label) => ({ label, revenue: 500, orders: 1 }));
    answer({ series: hours });
    await open('/stats/2026-01-15_2026-01-15_2026-01-13_2026-01-14');
    expect(await screen.findByLabelText('Sales by hour. Best hour: Rs 500')).toBeOnTheScreen();
    expect(screen.queryByTestId('before-0', { includeHiddenElements: true })).toBeNull();
  });

  it('number the days when one of them is longer', async () => {
    const day = (label: string) => ({ label, revenue: 100, orders: 1 });
    answer({}, { series: ['2026-01-05', '2026-01-06', '2026-01-07'].map(day) });
    await open('/stats/week');
    expect(await screen.findByText('Day 3', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('draw nothing when nothing was sold', async () => {
    const empty = { series: period.series.map((day) => ({ ...day, revenue: 0 })), revenue: 0 };
    answer(empty, empty);
    await open('/stats/week');
    expect(await screen.findByText('More figures')).toBeOnTheScreen();
    expect(screen.queryByText('Sales by day')).not.toBeOnTheScreen();
  });

  it('do not say how many times over a tiny figure grew', async () => {
    answer({}, { revenue: 100 });
    await open('/stats/week');
    expect(await screen.findByLabelText(/^Sales, .* Over \+999%$/)).toBeOnTheScreen();
  });

  it('can be read again after a failure', async () => {
    server.use(
      get('/api/stats/period', () =>
        HttpResponse.json({ error: 'Shopify said 503' }, { status: 500 }),
      ),
    );
    await open('/stats/week');
    expect(await screen.findByText(/Shopify said 503/)).toBeOnTheScreen();
    answer();
    await press('Try again');
    expect(await screen.findByLabelText(/^Sales, Last week/)).toBeOnTheScreen();
  });

  it('can be picked', async () => {
    const asked = answer();
    await open('/stats/pick');
    expect(await button('From: Jan 9, 2026')).toBeOnTheScreen();
    await press('To: Jan 8, 2026');
    await act(() => fireEvent.press(screen.getByTestId('calendar')));
    await press('Compare');
    expect(await screen.findByText('Jan 9 – Jan 15, 2026')).toBeOnTheScreen();
    expect(asked).toEqual(['2026-01-09 2026-01-15', '2026-01-02 2026-01-05']);
  });

  it('are checked before they are read, and the problem is read out', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const asked = answer();
    await open('/stats/pick');
    // The first "To" becomes January 5, before its "From".
    await press('To: Jan 15, 2026');
    await act(() => fireEvent.press(screen.getByTestId('calendar')));
    await press('Compare');
    expect(await screen.findByText('The last day is before the first one')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('The last day is before the first one');
    expect(asked).toEqual([]);
  });

  it('says so when a link names no days', async () => {
    answer();
    await open('/stats/2030-01');
    expect(await screen.findByText('Nothing to compare')).toBeOnTheScreen();
  });
});
