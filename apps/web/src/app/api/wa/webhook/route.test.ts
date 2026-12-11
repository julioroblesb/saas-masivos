import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(), update: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(),
}));
const company = '11111111-1111-4111-8111-111111111111';
const secret = 'tenant-webhook-secret-test-only-123456789';
vi.mock('@/config/env', () => ({ getEnv: () => ({ INTERNAL_TOKEN: 'different-internal-token-test-only-123456789' }) }));
vi.mock('@/server/db/webhook-secrets', () => ({ getTenantWebhookSecret: async () => secret }));
vi.mock('@/server/observability/logger', () => ({ createLogger: () => ({ info: vi.fn(), error: vi.fn() }) }));
vi.mock('@/utils/supabase/admin', () => ({ getSupabaseAdmin: () => ({
  rpc: mocks.rpc,
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }), update: mocks.update }),
}) }));

function request(data: object, key = secret, tenant = company) {
  return new Request('https://www.crmrenova.com/api/wa/webhook', { method: 'POST', headers: { 'x-evolution-webhook-secret': key, 'x-company-id': tenant }, body: JSON.stringify({ id: 'event-1', instance: 'company_test', ...data }) });
}
describe('WhatsApp webhook session synchronization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.maybeSingle.mockResolvedValue({ data: { company_id: company, connection_started_at: '2026-12-11T12:00:00Z' }, error: null });
    mocks.rpc.mockImplementation(async name => ({ data: name === 'rpc_claim_evolution_webhook' ? true : null, error: null }));
    mocks.eq.mockReturnValue({ eq: async () => ({ error: null }) });
    mocks.update.mockReturnValue({ eq: mocks.eq });
  });
  it('records the linked number and preserves the original connection time', async () => {
    const response = await POST(request({ event: 'CONNECTION_UPDATE', data: { state: 'open', phoneNumber: '51999888777' } }));
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'conectado', phone_number: '51999888777', connection_started_at: '2026-12-11T12:00:00Z' }));
    expect(mocks.eq).toHaveBeenCalledWith('company_id', company);
    expect(mocks.rpc).not.toHaveBeenCalledWith('rpc_mark_campaign_reply', expect.anything());
  });
  it('clears the number on a real logout', async () => {
    await POST(request({ event: 'CONNECTION_UPDATE', data: { state: 'close' } }));
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'desconectado', phone_number: null, connection_started_at: null }));
  });
  it('rejects invalid secrets and crossed tenant headers before writing anything', async () => {
    expect((await POST(request({ event: 'CONNECTION_UPDATE', data: { state: 'open' } }, 'wrong'))).status).toBe(401);
    expect((await POST(request({ event: 'CONNECTION_UPDATE', data: { state: 'open' } }, secret, 'other-company'))).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('ignores duplicate connection events and still tracks incoming replies', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: false, error: null });
    const duplicate = await POST(request({ event: 'CONNECTION_UPDATE', data: { state: 'open' } }));
    expect(await duplicate.json()).toEqual({ success: true, duplicate: true });
    expect(mocks.update).not.toHaveBeenCalled();
    await POST(request({ event: 'MESSAGES_UPSERT', data: { key: { id: 'reply-1', remoteJid: '51999888777@s.whatsapp.net', fromMe: false } } }));
    expect(mocks.rpc).toHaveBeenCalledWith('rpc_mark_campaign_reply', expect.objectContaining({ p_company_id: company, p_phone: '51999888777' }));
  });
});
