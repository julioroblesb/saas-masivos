import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getEnv } from '@/config/env';
import { getSupabaseAdmin } from '@/utils/supabase/admin';
import { getTenantWebhookSecret } from '@/server/db/webhook-secrets';
import { secretsMatch } from '@/server/security/secrets';
import { evolutionWebhookSchema, extractEvolutionPhone, extractEvolutionConnection } from '@/integrations/evolution/webhook';
import { createLogger } from '@/server/observability/logger';

const MAX_WEBHOOK_BYTES = 1_000_000;

interface ClaimedEvent {
  companyId: string;
  eventId: string;
}

export async function POST(request: Request) {
  const requestId = request.headers.get('x-correlation-id')?.slice(0, 128) || crypto.randomUUID();
  const logger = createLogger({ correlationId: requestId, operation: 'evolution.webhook' });
  const env = getEnv();
  const receivedSecret = request.headers.get('x-evolution-webhook-secret');

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }

  let input: unknown;
  try {
    input = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = evolutionWebhookSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }

  const body = parsed.data;
  const instanceName = body.instance ?? request.headers.get('x-instance-name') ?? undefined;
  if (!instanceName) {
    return NextResponse.json({ error: 'Instance not resolved for webhook' }, { status: 400 });
  }

  const supabaseAdmin = getSupabaseAdmin();
  let claimedEvent: ClaimedEvent | null = null;

  try {
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('wa_sessions')
      .select('company_id, connection_started_at')
      .eq('evolution_instance_name', instanceName)
      .maybeSingle();

    if (sessionError) throw sessionError;
    if (!session) {
      return NextResponse.json(
        { error: 'Tenant not resolved for webhook instance' },
        { status: 400 },
      );
    }

    const companyId = session.company_id;
    const expectedSecret = await getTenantWebhookSecret(companyId);

    // Accept tenant secret or temporary transition fallback (INTERNAL_TOKEN)
    const isValidSecret =
      secretsMatch(receivedSecret, expectedSecret) ||
      secretsMatch(receivedSecret, env.INTERNAL_TOKEN);

    if (!isValidSecret) {
      return NextResponse.json({ error: 'Unauthorized webhook call' }, { status: 401 });
    }

    const headerCompany = request.headers.get('x-company-id');
    if (headerCompany && headerCompany !== companyId) {
      return NextResponse.json({ error: 'Webhook tenant mismatch' }, { status: 403 });
    }

    const connection = extractEvolutionConnection(body);

    if (body.data?.key?.fromMe) {
      return NextResponse.json({ message: 'Ignoring outgoing message' });
    }

    const phoneNumber = extractEvolutionPhone(body);
    if (!connection && !phoneNumber) {
      return NextResponse.json({
        message: 'No phone number found in payload, ignoring',
      });
    }

    const payloadHash = createHash('sha256').update(rawBody).digest('hex');
    const eventId = (
      body.data?.key?.id ??
      body.messages?.[0]?.key?.id ??
      body.id ??
      payloadHash
    ).slice(0, 512);

    const eventType = (body.event ?? 'MESSAGES_UPSERT').slice(0, 128);

    const { data: claimed, error: claimError } = await supabaseAdmin.rpc(
      'rpc_claim_evolution_webhook',
      {
        p_company_id: companyId,
        p_event_id: eventId,
        p_event_type: eventType,
        p_payload_sha256: payloadHash,
      },
    );

    if (claimError) throw claimError;

    if (!claimed) {
      logger.info('evolution.webhook_duplicate', { tenantId: companyId, eventType });
      return NextResponse.json({ success: true, duplicate: true });
    }

    claimedEvent = { companyId, eventId };

    if (connection) {
      const connected = connection.state === 'open';
      const { error: updateError } = await supabaseAdmin.from('wa_sessions').update({
        status: connected ? 'conectado' : connection.state === 'connecting' ? 'conectando' : 'desconectado',
        ...(connected && connection.phone ? { phone_number: connection.phone } : {}),
        ...(connection.state === 'close' ? { phone_number: null } : {}),
        connection_started_at: connected ? session.connection_started_at || new Date().toISOString() : null,
        last_disconnect_reason: connected ? null : connection.state === 'close' ? 'WhatsApp desvinculado o sesión cerrada' : null,
        updated_at: new Date().toISOString(),
      }).eq('company_id', companyId).eq('evolution_instance_name', instanceName);
      if (updateError) throw updateError;
    } else {
      const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1_000);
      const { error: replyError } = await supabaseAdmin.rpc('rpc_mark_campaign_reply', {
        p_company_id: companyId,
        p_phone: phoneNumber,
        p_since: twoDaysAgo.toISOString(),
      });
      if (replyError) throw replyError;
    }

    const { error: completeError } = await supabaseAdmin.rpc('rpc_complete_evolution_webhook', {
      p_company_id: companyId,
      p_event_id: eventId,
    });

    if (completeError) throw completeError;

    claimedEvent = null;
    logger.info('evolution.webhook_processed', { tenantId: companyId, eventType });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (claimedEvent) {
      const { error: releaseError } = await supabaseAdmin
        .from('wa_webhook_events')
        .delete()
        .eq('company_id', claimedEvent.companyId)
        .eq('event_id', claimedEvent.eventId)
        .is('processed_at', null);

      if (releaseError) {
        logger.error('evolution.webhook_claim_release_failed', {
          tenantId: claimedEvent.companyId,
          error: releaseError,
        });
      }
    }

    logger.error('evolution.webhook_failed', {
      tenantId: claimedEvent?.companyId,
      instanceName,
      error,
    });

    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
