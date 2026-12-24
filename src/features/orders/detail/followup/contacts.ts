import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { useToken } from '@/features/auth';
import { request } from '@/shared/api';

const text = z.string().nullish();

export const contactsReply = z.object({
  settings: z.object({
    postexWhatsapp: text,
    postexEmail: text,
    senderName: text,
    senderEmail: text,
    senderPhone: text,
  }),
  /** Used for what the settings leave empty. */
  contactDefaults: z.object({ name: z.string(), email: text, phone: text }),
});

/** Whom to write to, and who signs. */
export type Contacts = {
  postexWhatsApp: string;
  postexEmail: string;
  store: string;
  sender: string;
  email: string;
  phone: string;
};

const trimmed = (...choices: (string | null | undefined)[]) =>
  choices.map((choice) => choice?.trim()).find(Boolean) ?? '';

async function readContacts(token: string): Promise<Contacts> {
  const { settings, contactDefaults } = await request('/api/ops/service', {
    schema: contactsReply,
    token,
  });
  return {
    postexWhatsApp: trimmed(settings.postexWhatsapp),
    postexEmail: trimmed(settings.postexEmail),
    store: trimmed(contactDefaults.name),
    sender: trimmed(settings.senderName),
    email: trimmed(settings.senderEmail, contactDefaults.email),
    phone: trimmed(settings.senderPhone, contactDefaults.phone),
  };
}

export function useContacts(storeId: string) {
  const token = useToken();
  return useQuery({
    queryKey: ['follow-up-contacts', storeId],
    queryFn: () => readContacts(token),
  });
}
