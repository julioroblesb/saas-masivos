'use client';

import { useId } from 'react';
import { RevenueChart } from '@/components/ui/revenue-chart';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Check, ChevronRight, MessageSquare, Users } from 'lucide-react';
import { formatBusinessDateTime, formatDateOnly } from '@/lib/business-date';

const money = (value: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value);

interface SpaDashboardProps {
  metrics: {
    clients_today: number;
    revenue_today: number;
    auto_messages_7d: number;
    recovered_clients: number;
    total_clients: number;
    pending_messages: number;
  };
  recentActivity: Array<{
    id: string;
    contact_name: string;
    contact_phone: string;
    service_name: string;
    price_charged: number;
    status: string;
    visit_date: string;
  }>;
  chartData: Array<{ date: string; revenue: number; visits: number }>;
}

const statuses: Record<string, { label: string; color: string }> = {
  completado: {
    label: 'Completada',
    color: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  agendado: {
    label: 'Agendada',
    color: 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  },
  agendada: {
    label: 'Agendada',
    color: 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
  },
  en_curso: {
    label: 'En curso',
    color: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  },
  cancelado: {
    label: 'Cancelada',
    color: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  },
  no_asistio: {
    label: 'No asistió',
    color: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  },
};

export function SpaDashboard({ metrics, recentActivity = [], chartData = [] }: SpaDashboardProps) {
  const chartId = useId();
  const revenue = chartData.reduce((total, day) => total + Number(day.revenue || 0), 0);
  const visits = chartData.reduce((total, day) => total + Number(day.visits || 0), 0);
  const stats = [
    {
      title: 'Ingresos de hoy',
      value: money(metrics.revenue_today || 0),
      caption: 'Servicios completados',
      href: '/dashboard/atenciones?view=historial',
    },
    {
      title: 'Atenciones de hoy',
      value: metrics.clients_today || 0,
      caption: 'Consulta la actividad de tu equipo',
      href: '/dashboard/agenda',
    },
    {
      title: 'Clientes registrados',
      value: metrics.total_clients || 0,
      caption: 'Tu comunidad de clientes',
      href: '/dashboard/clientes',
    },
    {
      title: 'Mensajes automáticos',
      value: metrics.auto_messages_7d || 0,
      caption: 'Enviados en los últimos 7 días',
      href: '/dashboard/mensajeria',
    },
  ];
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        {stats.map((stat) => (
          <div className="workspace-panel workspace-stat" key={stat.title}>
            <dt>{stat.title}</dt>
            <dd className="text-ink dark:text-white">
              <span className="block">{stat.value}</span>
              <Link
                href={stat.href}
                className="mt-3 flex min-h-8 items-center justify-between gap-2 text-xs text-muted hover:text-primary"
              >
                <span>{stat.caption}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </dd>
          </div>
        ))}
      </dl>

      {metrics.total_clients === 0 && (
        <section className="workspace-panel p-5 sm:p-6" aria-labelledby="getting-started">
          <h2 id="getting-started" className="text-lg">
            Prepara tu primera atención
          </h2>
          <p className="mt-2 text-sm text-muted">
            Empieza por tu catálogo, registra un cliente y reserva su primera cita.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/dashboard/servicios" className="btn btn-outline-primary">
              1. Crear servicios
            </Link>
            <Link href="/dashboard/clientes" className="btn btn-outline-primary">
              2. Registrar clientes
            </Link>
            <Link href="/dashboard/agenda" className="btn btn-primary">
              3. Agendar una cita
            </Link>
          </div>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
        <section
          className="workspace-panel min-w-0 p-5 sm:p-6"
          aria-labelledby={`${chartId}-title`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id={`${chartId}-title`} className="text-base font-semibold">
                Así va tu semana
              </h2>
              <p className="mt-1 text-xs text-muted">
                Ingresos de servicios completados · últimos 7 días
              </p>
            </div>
            <span className="rounded-lg border border-black-light px-2.5 py-1.5 text-xs font-medium text-muted dark:border-dark-light">
              Soles · PEN
            </span>
          </div>
          <div className="my-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-2xl font-semibold tracking-tight">{money(revenue)}</span>
            <span className="text-sm text-muted">{visits} atenciones en el período</span>
          </div>
          {chartData.length ? (
            <>
              <div>
                <RevenueChart data={chartData} />
              </div>
              <details className="mt-1 text-xs text-muted">
                <summary className="min-h-8 cursor-pointer py-2 hover:text-primary">
                  Ver cifras por día
                </summary>
                <table className="mt-2 w-full">
                  <caption className="sr-only">Ingresos y atenciones por día</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="py-2 text-left">
                        Fecha
                      </th>
                      <th scope="col" className="text-right">
                        Atenciones
                      </th>
                      <th scope="col" className="text-right">
                        Ingresos
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {chartData.map((day) => (
                      <tr key={day.date}>
                        <th scope="row" className="py-2 text-left font-normal">
                          {formatDateOnly(day.date)}
                        </th>
                        <td className="text-right">{day.visits}</td>
                        <td className="text-right">{money(Number(day.revenue) || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          ) : (
            <div className="workspace-empty">
              <CalendarDays className="size-8 text-muted" aria-hidden="true" />
              <p>El gráfico aparecerá cuando completes tu primera atención.</p>
              <Link className="btn btn-outline-primary" href="/dashboard/atenciones">
                Ir a atenciones
              </Link>
            </div>
          )}
        </section>
        <section className="workspace-panel flex flex-col p-5 sm:p-6" aria-labelledby="daily-tools">
          <h2 id="daily-tools" className="text-base font-semibold">
            Todo listo para tu día
          </h2>
          <p className="mt-1 text-xs text-muted">Accesos a lo que más necesitas.</p>
          <div className="mt-5 space-y-2">
            {[
              {
                href: '/dashboard/agenda',
                label: 'Organizar mi agenda',
                hint: 'Consulta citas y reserva horarios',
                icon: CalendarDays,
              },
              {
                href: '/dashboard/clientes',
                label: 'Encontrar un cliente',
                hint: 'Datos e historial en un solo lugar',
                icon: Users,
              },
              {
                href: '/dashboard/cobranza',
                label: 'Revisar cobros pendientes',
                hint: 'Saldos, vencimientos y abonos',
                icon: Check,
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex min-h-20 items-center gap-3 rounded-xl p-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  <item.icon size={19} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-1 block text-xs text-muted">{item.hint}</span>
                </span>
                <ChevronRight size={16} className="text-muted" aria-hidden="true" />
              </Link>
            ))}
          </div>
          <Link
            href="/dashboard/mensajeria"
            className="mt-auto flex items-center gap-3 border-t border-black-light pt-5 text-sm dark:border-dark-light"
          >
            <MessageSquare size={18} className="text-primary" aria-hidden="true" />
            <span className="flex-1">
              {metrics.pending_messages
                ? `${metrics.pending_messages} mensajes pendientes`
                : 'Consulta tus mensajes programados'}
            </span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <p className="mt-3 text-xs text-muted">
            {metrics.recovered_clients || 0} clientes regresaron después de recibir un mensaje.
          </p>
        </section>
      </div>

      <section className="workspace-panel overflow-hidden" aria-labelledby="recent-visits">
        <div className="flex items-center justify-between gap-3 border-b border-black-light p-5 dark:border-dark-light sm:px-6">
          <div>
            <h2 id="recent-visits" className="text-base font-semibold">
              Actividad reciente
            </h2>
            <p className="mt-1 text-xs text-muted">Las últimas atenciones de tu negocio.</p>
          </div>
          <Link
            className="flex min-h-10 shrink-0 items-center gap-1 text-sm font-semibold text-primary"
            href="/dashboard/atenciones"
          >
            Ver todas
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        {!recentActivity.length ? (
          <div className="workspace-empty">
            <CalendarDays className="size-8 text-muted" aria-hidden="true" />
            <h3 className="text-base">Tu próxima atención empieza aquí</h3>
            <p>Agenda una cita para empezar a construir el historial de tus clientes.</p>
            <Link href="/dashboard/agenda" className="btn btn-primary">
              Abrir agenda
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-black-light dark:divide-dark-light">
            {recentActivity.slice(0, 5).map((visit) => {
              const status = statuses[visit.status] ?? {
                label: visit.status,
                color: 'bg-zinc-100 text-zinc-700',
              };
              return (
                <li
                  key={visit.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6"
                >
                  <span
                    className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 sm:flex"
                    aria-hidden="true"
                  >
                    {visit.contact_name?.charAt(0) || 'C'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {visit.contact_name || 'Sin nombre'}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {visit.service_name || 'Servicio'} ·{' '}
                      {formatBusinessDateTime(visit.visit_date)}
                    </span>
                  </span>
                  <span className="text-sm font-semibold">{money(visit.price_charged || 0)}</span>
                  <span className={`workspace-status ${status.color}`}>{status.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
