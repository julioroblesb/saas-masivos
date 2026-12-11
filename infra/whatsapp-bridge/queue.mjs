// Called by a systemd oneshot. The timer never overlaps a running invocation.
const secret = process.env.CRON_SECRET;
const origin = process.env.APP_ORIGIN;
if (!secret || !origin) throw new Error('Queue worker environment is incomplete');
const response = await fetch(new URL('/api/cron/process-queue', origin), {
  headers: { authorization: `Bearer ${secret}`, 'user-agent': 'CRM-Renova-Queue/1.0' },
  redirect: 'error', signal: AbortSignal.timeout(65_000),
});
if (!response.ok) throw new Error(`Queue endpoint HTTP ${response.status}`);
const result = await response.json();
console.log(JSON.stringify({ event: 'queue.tick', companiesEvaluated: result.companiesEvaluated ?? 0 }));
