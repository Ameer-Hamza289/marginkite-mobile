import { z } from 'zod';

import { isManager, type Me } from '@/features/auth';
import type { StoreRead } from '@/features/business';
import { request } from '@/shared/api';

const rule = z.object({
  when: z.enum(['city', 'province', 'codOver']),
  /** A name, or an amount for `codOver`. */
  value: z.union([z.string(), z.number()]),
  courier: z.string(),
});

const settings = z.object({
  autoBook: z.boolean(),
  autoFulfillExternal: z.boolean(),
  riskHold: z.boolean(),
  notifyCustomer: z.boolean(),
  confirmTag: z.string(),
  autoIntervalMinutes: z.number(),
  lookbackDays: z.number(),
  /** Empty for the first connected one. */
  defaultCourier: z.string(),
  courierChoice: z.enum(['off', 'suggest', 'auto']),
  courierRules: z.array(rule),
  defaultWeightKg: z.number(),
  orderType: z.string(),
  transactionNotes: z.string(),
  trackingUrlTemplate: z.string(),
  /** Empty for the courier's own choice. */
  pickupAddressCode: z.string(),
  postexWhatsapp: z.string(),
  postexEmail: z.string(),
  senderName: z.string(),
  senderEmail: z.string(),
  senderPhone: z.string(),
  codLateDays: z.number(),
  /** Empty for what is usual in the store's country. */
  codTaxPercent: z.union([z.string(), z.number()]),
});

/** What one check of the orders did. */
const outcome = z.object({
  /** Tells one check from another. */
  at: z.string(),
  trigger: z.string(),
  booked: z.number(),
  fulfilled: z.number(),
  review: z.number(),
  failed: z.number(),
  held: z.number().optional(),
  /** Why it broke off. */
  error: z.string().optional(),
  /** Set when another check was going on, so that this one did nothing. */
  skipped: z.string().optional(),
});

const text = z.string().nullish();

export const automationReply = z.object({
  running: z.boolean(),
  lastRun: z.string().nullable(),
  /** Null while nothing is switched on. */
  nextRun: z.string().nullable(),
  lastSummary: outcome.nullable(),
  settings,
  contactDefaults: z.object({ name: text, email: text, phone: text }),
});

const changedValue = z.union([z.string(), z.boolean(), z.number()]).nullish();

const approval = z.object({
  id: z.string(),
  status: z.enum(['pending', 'approved', 'rejected']),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
  by: z.string(),
  decidedBy: z.string().nullable(),
  changes: z.array(
    z.object({ key: z.string(), label: z.string(), from: changedValue, to: changedValue }),
  ),
});

export const approvalsReply = z.object({ approvals: z.array(approval), canDecide: z.boolean() });
/**
 * The check that was asked for, or the one before it when another is going on. Null when there was none
 * before, or when no courier is connected.
 */
export const checkReply = outcome.nullable();
export const addressesReply = z.array(
  z.object({ code: z.string(), type: z.string().nullish(), city: z.string().nullish() }),
);
export const activityReply = z.array(
  z.object({
    at: z.string(),
    type: z.string(),
    message: z.string(),
    /** `auto` for what the service did by itself. */
    source: z.string().nullish(),
  }),
);
/** `pendingApproval` is what a store manager saved that waits for the owner or an admin. */
export const settingsSavedReply = z.object({
  autoBook: z.boolean(),
  pendingApproval: approval.nullish(),
});
export const decidedReply = z.object({ id: z.string() });

export type Settings = z.infer<typeof settings>;
export type CourierRule = z.infer<typeof rule>;
export type Outcome = z.infer<typeof outcome>;
export type Approval = z.infer<typeof approval>;
export type SettingsSaved = z.infer<typeof settingsSavedReply>;
export type ChangedValue = z.infer<typeof changedValue>;
export type Event = z.infer<typeof activityReply>[number];
export type Automation = z.infer<typeof automationReply> & z.infer<typeof approvalsReply>;

export const AUTOMATION = 'automation';
export const ACTIVITY = 'activity';

const noApprovals = { approvals: [], canDecide: false };

/** The server shows what waits for approval only to those who run the store. */
export const readAutomation = ({ role }: NonNullable<Me['store']>): StoreRead<Automation> => ({
  name: AUTOMATION,
  load: async (token) => {
    const [service, approvals] = await Promise.all([
      request('/api/ops/service', { schema: automationReply, token }),
      isManager(role)
        ? request('/api/approvals', { schema: approvalsReply, token })
        : Promise.resolve(noApprovals),
    ]);
    return { ...service, ...approvals };
  },
});

export const readActivity: StoreRead<{ events: Event[] }> = {
  name: ACTIVITY,
  load: async (token) => ({
    events: await request('/api/ops/activity', { schema: activityReply, token }),
  }),
};

export const readAddresses = (token: string) =>
  request('/api/postex/addresses', { schema: addressesReply, token });

/** Only what is named changes. */
export const saveSettings = (token: string, changed: Partial<Settings>) =>
  request('/api/settings', { schema: settingsSavedReply, method: 'PUT', token, body: changed });

/**
 * Up to 25 orders are booked, one after the other. Asking twice does no harm: the server makes one check at a
 * time, and an order that has a parcel is not booked again.
 */
const CHECK_TIMEOUT_MS = 180_000;

export const checkNow = (token: string) =>
  request('/api/ops/service/run', {
    schema: checkReply,
    token,
    body: {},
    timeoutMs: CHECK_TIMEOUT_MS,
  });

export type Decision = 'approve' | 'reject';

export const decide = (token: string, id: string, decision: Decision) =>
  request(`/api/approvals/${encodeURIComponent(id)}/${decision}`, {
    schema: decidedReply,
    token,
    body: {},
  });
