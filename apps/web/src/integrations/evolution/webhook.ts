import { z } from 'zod';

export const evolutionWebhookSchema = z
  .object({
    id: z.string().optional(),
    event: z.string().optional(),
    instance: z.string().optional(),
    from: z.string().optional(),
    phone: z.string().optional(),
    data: z
      .object({
        key: z
          .object({
            id: z.string().optional(),
            fromMe: z.boolean().optional(),
            remoteJid: z.string().optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    messages: z
      .array(
        z
          .object({
            from: z.string().optional(),
            key: z
              .object({
                id: z.string().optional(),
                remoteJid: z.string().optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

export type EvolutionWebhook = z.infer<typeof evolutionWebhookSchema>;

export function extractEvolutionConnection(body: EvolutionWebhook) {
  if (body.event?.toUpperCase().replaceAll('.', '_') !== 'CONNECTION_UPDATE') return null;
  const state = body.data?.state;
  if (state !== 'open' && state !== 'connecting' && state !== 'close') return null;
  const rawPhone = body.data?.phoneNumber;
  const phone = typeof rawPhone === 'string' ? rawPhone.replace(/\D/g, '') : '';
  return { state, phone: /^\d{8,20}$/.test(phone) ? phone : null };
}

export function extractEvolutionPhone(body: EvolutionWebhook): string {
  const jid =
    body.data?.key?.remoteJid ??
    body.from ??
    body.messages?.[0]?.from ??
    body.messages?.[0]?.key?.remoteJid ??
    body.phone ??
    '';

  return jid.split('@')[0]?.replace(/\D/g, '') ?? '';
}
