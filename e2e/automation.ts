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
export function createFakeAutomation() {
  let settings: Settings = freshSettings();
  const approval = freshApproval();
  const events: { at: string; type: string; message: string; source?: string }[] = freshEvents();
  let lastRun: string | null = null;

  const service = () => ({
    autoBook: settings.autoBook,
    autoFulfillExternal: settings.autoFulfillExternal,
    running: false,
    lastRun,
    nextRun: settings.autoBook ? minutesFromNow(4) : null,
    lastSummary: lastRun ? { at: lastRun, trigger: 'manual', ...checked } : null,
    settings,
    contactDefaults: { name: 'Pearl House', email: 'care@example.com', phone: '0300 1112223' },
  });

  function read(path: string): Answer | null {
    if (path === '/api/ops/service') return ok(service());
    if (path === '/api/ops/activity') return ok(events);
    if (path === '/api/approvals') return ok({ approvals: [approval], canDecide: true });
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
    if (isApproved) settings = { ...settings, postexEmail: 'help@postex.pk' };
    return ok(approval);
  }

  /** Null when the request is about something else. */
  return function answer(method: string, path: string, body: Record<string, unknown>) {
    if (method === 'GET') return read(path);
    if (method === 'PUT' && path === '/api/settings') {
      settings = { ...settings, ...body } as Settings;
      return ok(settings);
    }
    if (method === 'POST' && path === '/api/ops/service/run') {
      lastRun = minutesFromNow(0);
      return ok({ at: lastRun, trigger: 'manual', ...checked });
    }
    const [, decision] = path.match(/^\/api\/approvals\/[\w-]{36}\/(approve|reject)$/) ?? [];
    return method === 'POST' && decision ? decide(decision === 'approve') : null;
  };
}
