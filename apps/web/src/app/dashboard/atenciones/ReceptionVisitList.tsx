'use client';

import { CalendarClock, Check, CheckCircle2, Plus, UserCheck, XCircle } from 'lucide-react';
import type { AtencionVisit } from './types';
import { formatBusinessDateKey, formatBusinessDateTime, formatDateOnly } from '@/lib/business-date';
import { ClientProfileInteractiveName } from '@/components/clients/ClientProfilePopover';
import { PaymentHistory } from '@/components/payments/PaymentHistory';

interface Props {
  visits: AtencionVisit[];
  history?: boolean;
  searching?: boolean;
  upcoming?: boolean;
  busy: boolean;
  onArrive: (visit: AtencionVisit) => void;
  onFinish: (visit: AtencionVisit) => void;
  onEdit: (visit: AtencionVisit) => void;
  onOutcome: (visit: AtencionVisit, status: 'no_asistio' | 'cancelado') => void;
  onExtra: (visit: AtencionVisit) => void;
  onPay: (visit: AtencionVisit) => void;
}
export const VISIT_LABELS: Record<string, string> = {
  agendado: 'Por recibir',
  en_curso: 'En atención',
  completado: 'Finalizada',
  cancelado: 'Cancelada',
  no_asistio: 'No asistió',
};

export function ReceptionVisitList({
  visits,
  history = false,
  searching = false,
  upcoming = false,
  busy,
  onArrive,
  onFinish,
  onEdit,
  onOutcome,
  onExtra,
  onPay,
}: Props) {
  if (!visits.length)
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-12 text-center dark:border-zinc-800 dark:bg-dark">
        <CheckCircle2 className="mx-auto mb-3 h-8 w-8 text-zinc-400" aria-hidden="true" />
        <p className="font-semibold">
          {searching
            ? 'No encontramos atenciones con esa búsqueda.'
            : history
              ? 'No hay atenciones en este historial.'
              : upcoming
                ? 'No hay próximas citas.'
                : 'Todo en orden por aquí.'}
        </p>
        <p className="mt-2 text-sm text-zinc-500">
          {searching
            ? 'Prueba con otro nombre, DNI, celular o servicio, o limpia la búsqueda.'
            : history
              ? 'Prueba otra fecha o búsqueda.'
              : upcoming
                ? 'Agenda una cita desde Nueva Atención o desde la agenda.'
                : 'Las citas reservadas aparecen por recibir. Marca la llegada cuando el cliente esté en el salón.'}
        </p>
      </div>
    );
  return (
    <div className="reception-list">
      {visits.map((visit) => {
        const price = Number(visit.price_charged || 0),
          paid = Number(visit.amount_paid || 0);
        const balance = Math.max(0, price - paid);
        const pending = visit.status === 'agendado',
          attending = visit.status === 'en_curso';
        const future = formatBusinessDateKey(visit.visit_date) > formatBusinessDateKey(new Date());
        return (
          <article
            key={visit.id}
            aria-label={`Atención de ${visit.contact_name || 'cliente'}`}
            className="reception-visit"
          >
            <div className="reception-visit-summary">
              <div className="reception-visit-identity">
                <div className="flex flex-wrap items-center gap-2">
                  <ClientProfileInteractiveName
                    client={visit.crm_marketing_contacts}
                    pendingBalance={balance}
                  />
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${attending ? 'bg-primary/10 text-primary' : pending ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'}`}
                  >
                    {VISIT_LABELS[visit.status] || visit.status}
                  </span>
                </div>
                <p className="text-sm text-zinc-500">
                  {visit.crm_marketing_contacts?.document_number
                    ? `DNI ${visit.crm_marketing_contacts.document_number} · `
                    : ''}
                  {visit.contact_phone || 'Sin celular'}
                </p>
                <p className="font-medium">{visit.service_name || 'Servicio'}</p>
                <p className="flex items-center gap-1.5 text-sm text-zinc-500">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {formatBusinessDateTime(visit.visit_date || visit.scheduled_date)} · Lima
                </p>
                {pending &&
                  formatBusinessDateKey(visit.visit_date) < formatBusinessDateKey(new Date()) && (
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                      Cita anterior sin resolver: registra lo ocurrido o reprograma.
                    </p>
                  )}
              </div>
              <div className="reception-visit-price">
                <p className="text-zinc-500">Total del servicio</p>
                <p className="text-xl font-bold tabular-nums">S/ {price.toFixed(2)}</p>
                {history && visit.status === 'completado' && (
                  <p
                    className={`mt-1 font-semibold ${balance ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}
                  >
                    {balance ? `Por cobrar S/ ${balance.toFixed(2)}` : 'Pagado completo'}
                  </p>
                )}
                {visit.debt_due_date && balance > 0 && (
                  <p className="mt-1 text-xs text-zinc-500">
                    Cobro: {formatDateOnly(visit.debt_due_date)}
                  </p>
                )}
              </div>
            </div>
            {history && (
              <details className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <summary className="cursor-pointer text-sm font-semibold">
                  Ver pagos y notas
                </summary>
                <div className="mt-3">
                  <PaymentHistory payments={visit.payments} />
                  {visit.notes && (
                    <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-500">{visit.notes}</p>
                  )}
                </div>
              </details>
            )}
            <div className="reception-visit-actions">
              {pending && (
                <button
                  className="btn btn-primary min-h-11 gap-2"
                  disabled={busy || future}
                  onClick={() => onArrive(visit)}
                >
                  <UserCheck className="h-4 w-4" />
                  El cliente llegó
                </button>
              )}
              {attending && (
                <button
                  className="btn btn-primary min-h-11 gap-2"
                  disabled={busy}
                  onClick={() => onFinish(visit)}
                >
                  <Check className="h-4 w-4" />
                  Finalizar y cobrar
                </button>
              )}
              {(pending || attending) && (
                <button
                  className="btn btn-outline-secondary min-h-11 gap-2"
                  disabled={busy}
                  onClick={() => onEdit(visit)}
                >
                  <CalendarClock className="h-4 w-4" />
                  Reprogramar / editar
                </button>
              )}
              {pending && (
                <button
                  className="btn btn-outline-secondary min-h-11"
                  disabled={busy || future}
                  onClick={() => onOutcome(visit, 'no_asistio')}
                >
                  No asistió
                </button>
              )}
              {(pending || attending) && (
                <button
                  className="btn btn-outline-secondary min-h-11 gap-1.5"
                  disabled={busy}
                  onClick={() => onOutcome(visit, 'cancelado')}
                >
                  <XCircle className="h-4 w-4" />
                  Cancelar cita
                </button>
              )}
              {(attending || visit.status === 'completado') && (
                <button
                  className="btn btn-outline-secondary min-h-11 gap-1.5"
                  disabled={busy}
                  onClick={() => onExtra(visit)}
                >
                  <Plus className="h-4 w-4" />
                  Otro servicio
                </button>
              )}
              {history && visit.status === 'completado' && balance > 0 && (
                <button
                  className="btn btn-primary min-h-11"
                  disabled={busy}
                  onClick={() => onPay(visit)}
                >
                  Registrar Abono
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
