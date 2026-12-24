import { Share } from 'react-native';

import { openLink } from '@/shared/links';
import type { Contacts } from './contacts';
import type { Message } from './message';

/** The server's names for how a message went out; `copy` is any way it does not know. */
export type Channel = 'whatsapp' | 'email' | 'copy';

/** Hands the message to another app. False when that did not happen. */
type Open = (message: Message) => Promise<boolean>;
export type Way = { channel: Channel; label: string; open: Open };

/** The whole message in one text; a subject that was cleared is left out. */
const inOne = (subject: string, body: string) => [subject, body].filter(Boolean).join('\n\n');
const bold = (words: string) => (words ? `*${words}*` : '');

/** As on the web: unlike a customer's, a support number may be a landline. */
function whatsAppUrl(written: string): string | null {
  const number = written.replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '92');
  return number.length >= 11 ? `https://wa.me/${number}` : null;
}

function whatsApp(number: string): Way | null {
  const url = whatsAppUrl(number);
  if (!url) return null;
  return {
    channel: 'whatsapp',
    label: 'WhatsApp PostEx',
    open: ({ subject, body }) =>
      openLink(`${url}?text=${encodeURIComponent(inOne(bold(subject.trim()), body))}`),
  };
}

function email(address: string): Way | null {
  if (!address) return null;
  return {
    channel: 'email',
    label: 'Email PostEx',
    open: ({ subject, body }) =>
      openLink(
        `mailto:${encodeURIComponent(address)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      ),
  };
}

const share: Way = {
  channel: 'copy',
  label: 'Share message',
  open: async ({ subject, body }) => {
    const { action } = await Share.share({ message: inOne(subject.trim(), body) });
    return action !== Share.dismissedAction;
  },
};

/** The ways to reach the courier, best first. The store only saves how to reach PostEx. */
export function waysToSend(courier: string | null | undefined, contacts: Contacts): Way[] {
  const toPostex =
    courier === 'postex' ? [whatsApp(contacts.postexWhatsApp), email(contacts.postexEmail)] : [];
  return [...toPostex.filter((way) => way !== null), share];
}
