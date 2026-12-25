import { idleText, messageTo } from '../message';

const parcel = { tracking: 'PX-7', order: '#7', city: 'Multan', cod: 0 };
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
  messageTo([{ ...parcel, followUp: { ...followUp, ...more } }], { ...contacts, ...who }, locale)
    .body;

describe('one message about several parcels', () => {
  const late = { ...parcel, followUp };
  const notPickedUp = {
    ...parcel,
    tracking: 'PX-8',
    order: '#8',
    city: null,
    followUp: { ...followUp, kind: 'pickup', title: 'Not picked up', sent: [{ at: '2026-01-16' }] },
  };

  it('lists each with its own request', () => {
    const { subject, body } = messageTo([late, notPickedUp], contacts, locale);

    expect(subject).toBe('Follow-up: 2 parcels need action - Pearl House');
    expect(body).toMatch(
      /\n1\. PX-7 \(order #7, Multan\)\nLatest: Booked \(Jan 15, 11:00\sAM\)\nIt has been at your Multan hub since/,
    );
    expect(body).toMatch(
      /\n\n2\. PX-8 \(order #8\)\nLatest: .*\nIt was booked but .*We have asked about this parcel before\.\n\nPlease/,
    );
  });

  it('gives the amount to collect of each, in the store currency', () => {
    const withCod = { ...late, cod: 4500 };
    const { body } = messageTo([withCod, notPickedUp], contacts, locale);

    expect(body).toMatch(/1\. PX-7 .*\nLatest: Booked \(.*\)\. COD: Rs 4,500\n/);
    expect(body).toMatch(/2\. PX-8 .*\nLatest: Booked \([^)]*\)\n/);
  });

  it('names what they have in common', () => {
    expect(messageTo([late, late], contacts, locale).subject).toMatch(/2 parcels .*\(Late\)/);
  });
});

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
