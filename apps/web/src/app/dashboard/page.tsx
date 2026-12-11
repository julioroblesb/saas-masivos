import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { WhatsappConnection } from '@/modules/whatsapp/WhatsappConnection';
import { SpaDashboard } from '@/modules/dashboard/SpaDashboard';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

export const metadata = { title: 'Resumen' };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ demoMessage?: string }>;
}) {
  const { demoMessage } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Verificar si es tenant
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, company_id')
    .eq('id', user.id)
    .single();

  if (profile?.role === 'super_admin') {
    redirect('/admin');
  }

  // Obtener estado de conexión WA
  // Llamar a RPC function para stats del spa
  const { data: spaStats, error: rpcError } = await supabase.rpc('rpc_get_spa_dashboard');

  let metrics = {
    clients_today: 0,
    revenue_today: 0,
    auto_messages_7d: 0,
    recovered_clients: 0,
    total_clients: 0,
    pending_messages: 0,
  };
  let recentActivity = [];
  let chartData = [];

  if (!rpcError && spaStats) {
    const data = Array.isArray(spaStats) ? spaStats[0] : spaStats;
    if (data.metrics) {
      metrics = { ...metrics, ...data.metrics };
    }
    if (data.recent_activity) {
      recentActivity = data.recent_activity;
    }
    if (data.chart_data) {
      chartData = data.chart_data;
    }
  }

  return (
    <div className="animate-in fade-in duration-500">
      <div className="workspace-page-heading">
        <div>
          <h1 className="type-page-title text-black dark:text-white">Tu negocio, de un vistazo</h1>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">
            Un buen día empieza con todo en orden. Aquí tienes tu resumen.
          </p>
        </div>
        <Link href="/dashboard/agenda" className="btn btn-primary">
          Abrir agenda <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium capitalize text-muted">
          {new Intl.DateTimeFormat('es-PE', {
            timeZone: 'America/Lima',
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }).format(new Date())}
        </p>
        <WhatsappConnection companyId={profile?.company_id} />
      </div>

      {user.is_anonymous && demoMessage && (
        <div
          role="status"
          className="mb-5 rounded-2xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-dark"
        >
          {demoMessage === 'queued'
            ? 'Tu demo está lista. La demostración de WhatsApp está en cola; recibirla depende de la conexión del remitente.'
            : 'Tu demo está lista para explorar. La demostración por WhatsApp no está disponible ahora porque el remitente está desconectado o los envíos están desactivados.'}
        </div>
      )}
      <SpaDashboard metrics={metrics} recentActivity={recentActivity} chartData={chartData} />
    </div>
  );
}
