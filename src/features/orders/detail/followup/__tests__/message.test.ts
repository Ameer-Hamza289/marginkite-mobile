import type { OrderDetail } from '../../schemas';
import { idleText, messageTo } from '../message';

const order = {
  order: { name: '#7', address: { city: 'Multan' } },
  tracking: 'PX-7',
  px: { amount: 0 },
} as OrderDetail;
const followUp = {
  kind: 'hub',
  title: 'Late',
  since: '2026-01-15T06:00:00Z',
  idleHours: 40,
  latest: 'Booked',
  sent: [] as { at: string }[],
  due: true,
};
const contacts = {
  postexWhatsApp: '',
  postexEmail: '',
  store: 'Pearl House',
  sender: '',
  email: '',
  phone: '',
};
const locale = { currency: 'PKR', timezone: 'Asia/Karachi' };
const write = (more: object = {}, who: object = {}) =>
  messageTo(order, { ...followUp, ...more }, { ...contacts, ...who }, locale).body;

describe('the message to the courier', () => {
  it.each([
    ['reattempt', /asked for a re-attempt on Jan 15, 11:00\sAM.*40 hours/],
    ['return', /on its way back to us/],
    ['review', /under review since/],
    ['enroute', /went out for delivery on/],
    ['hub', /at your Multan hub since/],
    ['pickup', /hasn't been picked up in 40 hours/],
    ['stuck', /no movement for 40 hours/],
    ['something new', /no movement for 40 hours/],
  ])('asks what fits a parcel stuck on "%s"', (kind, words) => {
    expect(write({ kind })).toMatch(words);
  });

  it('leaves out what is not known or nothing', () => {
    expect(write()).not.toMatch(/COD|Email|Contact/);
    expect(write()).toMatch(/Regards,\nPearl House$/);
  });

  it('is signed by a person, unless that is the store itself', () => {
    expect(write({}, { sender: 'Sana' })).toMatch(/Regards,\nSana\nPearl House$/);
    expect(write({}, { sender: 'pearl house' })).toMatch(/Regards,\nPearl House$/);
  });

  it('mentions that the courier was asked before', () => {
    expect(write()).not.toMatch(/before/);
    expect(write({ sent: [{ at: '2026-01-16T06:00:00Z' }] })).toMatch(/asked about .* before/);
  });

  it.each([
    [30, '30 hours'],
    [47, '47 hours'],
    [48, '2 days'],
    [74, '3 days'],
  ])('puts %i hours in words', (hours, words) => {
    expect(idleText(hours)).toBe(words);
  });
});
