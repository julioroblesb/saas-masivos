import { describe, expect, it } from 'vitest';
import { evolutionWebhookSchema, extractEvolutionPhone, extractEvolutionConnection } from './webhook';

describe('Evolution webhook contract', () => {
  it('recognizes connection events without treating a linked phone as a campaign reply', () => {
    expect(extractEvolutionConnection({ event: 'connection.update', data: { state: 'open', phoneNumber: '+51 999 888 777' } })).toEqual({ state: 'open', phone: '51999888777' });
    expect(extractEvolutionConnection({ event: 'CONNECTION_UPDATE', data: { state: 'close' } })).toEqual({ state: 'close', phone: null });
    expect(extractEvolutionConnection({ event: 'CONNECTION_UPDATE', data: { state: 'unknown' } })).toBeNull();
    expect(extractEvolutionConnection({ event: 'MESSAGES_UPSERT', data: { state: 'open' } })).toBeNull();
  });
  it('accepts and normalizes a messages upsert payload', () => {
    const payload = evolutionWebhookSchema.parse({
      event: 'MESSAGES_UPSERT',
      instance: 'company_123',
      data: {
        key: {
          id: 'message-123',
          fromMe: false,
          remoteJid: '51999-888-777@s.whatsapp.net',
        },
      },
    });

    expect(extractEvolutionPhone(payload)).toBe('51999888777');
  });

  it('supports legacy message arrays without trusting arbitrary values', () => {
    const payload = evolutionWebhookSchema.parse({
      messages: [{ key: { remoteJid: '51999999999@s.whatsapp.net' } }],
    });

    expect(extractEvolutionPhone(payload)).toBe('51999999999');
    expect(evolutionWebhookSchema.safeParse('not-an-object').success).toBe(false);
  });

  it('identifies outgoing messages', () => {
    const payload = evolutionWebhookSchema.parse({
      data: { key: { fromMe: true } },
    });

    expect(payload.data?.key?.fromMe).toBe(true);
  });
});
