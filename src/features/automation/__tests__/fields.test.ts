import type { Settings } from '../api';
import { changesOf, type Fields, fieldsOf, problemsOf } from '../fields';

const settings: Settings = {
  autoBook: false,
  autoFulfillExternal: false,
  riskHold: false,
  notifyCustomer: true,
  confirmTag: 'confirmed',
  autoIntervalMinutes: 5,
  lookbackDays: 21,
  defaultCourier: '',
  courierChoice: 'suggest',
  courierRules: [{ when: 'codOver', value: 15000, courier: 'postex' }],
  defaultWeightKg: 0.5,
  orderType: 'Normal',
  transactionNotes: '',
  trackingUrlTemplate: 'https://postex.pk/tracking?cn={tracking}',
  pickupAddressCode: '',
  postexWhatsapp: '',
  postexEmail: '',
  senderName: '',
  senderEmail: '',
  senderPhone: '',
  codLateDays: 10,
  codTaxPercent: '',
};
const typed = (part: Partial<Fields>) => ({ ...fieldsOf(settings), ...part });

it('sends nothing when nothing was changed', () => {
  expect(changesOf(typed({}), settings)).toEqual({});
});

it('sends only what was changed, as the server keeps it', () => {
  const fields = typed({
    autoBook: true,
    confirmTag: ' ok ',
    defaultWeightKg: '1.25',
    codTaxPercent: '4',
    courierRules: [
      { when: 'codOver', value: '20,000', courier: 'postex' },
      { when: 'city', value: ' Quetta ', courier: 'tcs' },
    ],
  });
  expect(changesOf(fields, settings)).toEqual({
    autoBook: true,
    confirmTag: 'ok',
    defaultWeightKg: 1.25,
    codTaxPercent: 4,
    courierRules: [
      { when: 'codOver', value: 20000, courier: 'postex' },
      { when: 'city', value: 'Quetta', courier: 'tcs' },
    ],
  });
});

it('can empty the tax, which is then the usual one', () => {
  const withTax = { ...settings, codTaxPercent: 4 };
  const fields = { ...fieldsOf(withTax), codTaxPercent: ' ' };
  expect(problemsOf(fields, withTax)).toEqual({});
  expect(changesOf(fields, withTax)).toEqual({ codTaxPercent: '' });
});

it.each<[Partial<Fields>, string]>([
  [{ confirmTag: ' ' }, 'confirmTag'],
  [{ autoIntervalMinutes: '1' }, 'autoIntervalMinutes'],
  [{ autoIntervalMinutes: '2.5' }, 'autoIntervalMinutes'],
  [{ lookbackDays: '2' }, 'lookbackDays'],
  [{ lookbackDays: '61' }, 'lookbackDays'],
  [{ lookbackDays: 'x' }, 'lookbackDays'],
  [{ defaultWeightKg: '0' }, 'defaultWeightKg'],
  [{ defaultWeightKg: '' }, 'defaultWeightKg'],
  [{ trackingUrlTemplate: 'https://postex.pk/' }, 'trackingUrlTemplate'],
  [{ trackingUrlTemplate: 'postex {tracking}' }, 'trackingUrlTemplate'],
  [{ postexEmail: 'help' }, 'postexEmail'],
  [{ senderEmail: 'a@b' }, 'senderEmail'],
  [{ codLateDays: '61' }, 'codLateDays'],
  [{ codTaxPercent: '21' }, 'codTaxPercent'],
  [{ codTaxPercent: 'much' }, 'codTaxPercent'],
  [{ courierRules: [{ when: 'city', value: ' ', courier: 'tcs' }] }, 'rule-0'],
  [{ courierRules: [{ when: 'codOver', value: '0', courier: 'tcs' }] }, 'rule-0'],
])('marks what the server would replace: %j', (part, name) => {
  expect(Object.keys(problemsOf(typed(part), settings))).toEqual([name]);
});

it('does not hold up a change because of something else that was saved wrong on the web', () => {
  const odd = { ...settings, lookbackDays: 400 };
  expect(problemsOf({ ...fieldsOf(odd), senderName: 'Sana' }, odd)).toEqual({});
});
