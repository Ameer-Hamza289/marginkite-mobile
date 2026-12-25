import type { Answer } from './fakeServer.ts';

const ok = (body: unknown): Answer => ({ status: 200, body });
const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

type Settings = ReturnType<typeof freshSettings>;

const freshSettings = () => ({
  autoBook: false,
  autoFulfillExternal: false,
  riskHold: false,
  notifyCustomer: false,
  confirmTag: 'confirmed',
  autoIntervalMinutes: 5,
  lookbackDays: 21,
  defaultCourier: '',
  courierChoice: 'suggest',
  courierRules: [{ when: 'city', value: 'Quetta', courier: 'tcs' }],
  defaultWeightKg: 0.5,
  orderType: 'Normal',
  transactionNotes: '',
  trackingCompany: 'Other',
  trackingUrlTemplate: 'https://postex.pk/tracking?cn={tracking}',
  pickupAddressCode: '',
  postexWhatsapp: '0300 7654321',
  postexEmail: '',
  senderName: '',
  senderEmail: '',
  senderPhone: '',
  codLateDays: 10,
  codTaxPercent: '',
});

const freshApproval = () => ({
  id: '22222222-2222-4222-8222-222222222222',
  kind: 'settings',
  status: 'pending',
  createdAt: minutesFromNow(-90),
  decidedAt: null as string | null,
  by: 'Bilal Raza',
  decidedBy: null as string | null,
  changes: [
    { key: 'postexEmail', label: 'Courier follow-up email', from: '', to: 'help@postex.pk' },
  ],
});

/** What a store manager cannot change alone. */
const needsApproval = [
  'postexWhatsapp',
  'postexEmail',
  'senderName',
  'senderEmail',
  'senderPhone',
  'autoBook',
  'autoFulfillExternal',
  'riskHold',
];

type Change = { key: string; label: string; from: unknown; to: unknown };

const checked = { booked: 1, fulfilled: 1, review: 1, failed: 0 };

const freshEvents = () => [
  {
    at: minutesFromNow(-30),
    type: 'review',
    message: '#1039 not auto-booked: city not found',
    source: 'auto',
  },
  { at: minutesFromNow(-45), type: 'booked', message: '#1021 booked with PostEx: PX-1021' },
];

/** What MarginKite does by itself: its settings, its checks and what waits for approval. */
export function createFakeAutomation(role = 'owner') {
  let settings: Settings = freshSettings();
  let approval: Omit<ReturnType<typeof freshApproval>, 'changes'> & { changes: Change[] } =
    freshApproval();
  const events: { at: string; type: string; message: string; source?: string }[] = freshEvents();
  let lastRun: string | null = null;

  const service = () => ({
    autoBook: settings.autoBook,
    autoFulfillExternal: settings.autoFulfillExternal,
    running: false,
    lastRun,
    // The real server names no time until a minute after it was switched on.
    nextRun: settings.autoBook && lastRun ? minutesFromNow(4) : null,
    lastSummary: lastRun ? { at: lastRun, trigger: 'manual', ...checked } : null,
    settings,
    contactDefaults: { name: 'Pearl House', email: 'care@example.com', phone: '0300 1112223' },
  });

  function read(path: string): Answer | null {
    if (path === '/api/ops/service') return ok(service());
    if (path === '/api/ops/activity') return ok(events);
    if (path === '/api/approvals')
      return ok({ approvals: [approval], canDecide: role !== 'manager' });
    if (path === '/api/postex/addresses')
      return ok([{ code: '001', type: 'Default Address', city: 'Lahore', address: '1 Mall Road' }]);
    return null;
  }

  function decide(isApproved: boolean): Answer {
    if (approval.status !== 'pending')
      return { status: 409, body: { error: 'This request was already decided or replaced' } };
    approval.status = isApproved ? 'approved' : 'rejected';
    approval.decidedAt = minutesFromNow(0);
    approval.decidedBy = 'Sana Malik';
    if (isApproved) {
      const asked = Object.fromEntries(approval.changes.map(({ key, to }) => [key, to]));
      settings = { ...settings, ...asked } as Settings;
    }
    return ok(approval);
  }

  /** A manager's change waits, in the place of an older request that shares a setting with it. */
  function save(body: Record<string, unknown>): Answer {
    const waits = (key: string) => role === 'manager' && needsApproval.includes(key);
    const entries = Object.entries(body);
    settings = { ...settings, ...Object.fromEntries(entries.filter(([key]) => !waits(key))) };
    const changes = entries
      .filter(([key]) => waits(key))
      .map(([key, to]) => ({ key, label: key, from: settings[key as keyof Settings], to }));
    if (!changes.length) return ok(settings);
    approval = { ...freshApproval(), changes };
    return ok({ ...settings, pendingApproval: approval });
  }

  /** Null when the request is about something else. */
  return function answer(method: string, path: string, body: Record<string, unknown>) {
    if (method === 'GET') return read(path);
    if (method === 'PUT' && path === '/api/settings') return save(body);
    if (method === 'POST' && path === '/api/ops/service/run') {
      lastRun = minutesFromNow(0);
      return ok({ at: lastRun, trigger: 'manual', ...checked });
    }
    const [, decision] = path.match(/^\/api\/approvals\/[\w-]{36}\/(approve|reject)$/) ?? [];
    return method === 'POST' && decision ? decide(decision === 'approve') : null;
  };
}
