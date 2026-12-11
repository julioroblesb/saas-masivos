'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { confirmAction } from '@/components/ui/confirm-action';
import { CustomDatePicker } from '@/components/ui/CustomDatePicker';
import {
  checkInVisitAction,
  rescheduleVisitAction,
  updateVisitStatusAction,
} from '../atenciones/actions';
import { VISIT_LABELS } from '../atenciones/ReceptionVisitList';
import { formatBusinessDateKey } from '@/lib/business-date';
import { useModalFocus } from '@/hooks/useModalFocus';

import React, { useState } from 'react';
import { X, User, Phone, Sparkles, Banknote, Calendar as CalendarIcon, Tag } from 'lucide-react';
import { formatBusinessDateTime, formatBusinessDateLabel } from '@/lib/business-date';
import type { AgendaVisit, AtencionStaff } from '../atenciones/types';
import { ClientProfileModal } from '@/components/clients/ClientProfileModal';
import { ClientProfileInteractiveName } from '@/components/clients/ClientProfilePopover';

interface VisitDetailsModalProps {
  visit: AgendaVisit;
  staffList: AtencionStaff[];
  onClose: () => void;
  onUpdated: (visit: AgendaVisit) => void;
}

export function VisitDetailsModal({
  visit,
  staffList,
  onClose,
  onUpdated,
}: VisitDetailsModalProps) {
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [newDate, setNewDate] = useState(visit.visit_date || '');
  const router = useRouter();
  const pending = visit.status === 'agendado',
    attending = visit.status === 'en_curso';
  const future = formatBusinessDateKey(visit.visit_date) > formatBusinessDateKey(new Date());
  const change = async (action: 'arrive' | 'reschedule' | 'no_asistio' | 'cancelado') => {
    if (action === 'no_asistio' || action === 'cancelado') {
      if (
        !(await confirmAction(
          'Se conservará en el historial.',
          action === 'no_asistio' ? '¿El cliente no asistió?' : '¿Cancelar esta cita?',
        ))
      )
        return;
    }
    if (action === 'reschedule' && (!newDate || new Date(newDate).getTime() <= Date.now())) {
      toast.error('Selecciona una fecha y hora futuras.');
      return;
    }
    setBusy(true);
    try {
      const result =
        action === 'arrive'
          ? await checkInVisitAction(visit.id)
          : action === 'reschedule'
            ? await rescheduleVisitAction(visit.id, newDate)
            : await updateVisitStatusAction(visit.id, action);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      onUpdated({
        ...visit,
        status: action === 'arrive' ? 'en_curso' : action === 'reschedule' ? 'agendado' : action,
        ...(action === 'reschedule' ? { visit_date: newDate, scheduled_date: newDate } : {}),
      });
      setRescheduling(false);
      toast.success(
        action === 'arrive'
          ? 'Llegada registrada. El cliente está en atención.'
          : 'Cita actualizada',
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  };
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(!isProfileModalOpen, dialogRef, onClose);

  if (!visit) return null;

  const contact = visit.crm_marketing_contacts;
  const service = visit.spa_services;
  const staff = staffList.find((s) => s.id === visit.staff_id);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'agendado':
        return 'bg-blue-500 text-white';
      case 'en_curso':
        return 'bg-amber-500 text-white';
      case 'completado':
        return 'bg-emerald-500 text-white';
      case 'cancelado':
        return 'bg-red-500 text-white';
      case 'no_asistio':
        return 'bg-zinc-500 text-white';
      default:
        return 'bg-zinc-500 text-white';
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[70]">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="visit-details-title"
          className="bg-white dark:bg-dark-light rounded-3xl w-full max-w-md flex flex-col overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800 animate-in fade-in zoom-in-95 duration-300 transition-all max-h-[85vh]"
        >
          {/* Header */}
          <div className="relative h-24 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
            <button
              type="button"
              aria-label="Cerrar detalles"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 bg-white/50 dark:bg-black/50 hover:bg-white dark:hover:bg-black rounded-full backdrop-blur-md transition-colors z-10 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X className="w-5 h-5 text-zinc-700 dark:text-zinc-300" />
            </button>
            <div className="absolute -bottom-10 left-6">
              <div className="w-20 h-20 bg-white dark:bg-dark border-4 border-white dark:border-dark-light rounded-2xl shadow-md flex items-center justify-center text-primary relative overflow-hidden group">
                <User className="w-8 h-8 relative z-10 group-hover:scale-110 transition-transform" />
                <div className="absolute inset-0 bg-primary/10 rounded-xl" />
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="overflow-y-auto custom-scrollbar flex-1 pb-4">
            <div className="pt-12 p-6 space-y-6">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2
                    id="visit-details-title"
                    className="text-2xl font-bold text-zinc-900 dark:text-white"
                  >
                    {contact ? (
                      <ClientProfileInteractiveName client={contact} />
                    ) : (
                      'Cliente sin nombre'
                    )}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${getStatusColor(
                      visit.status,
                    )}`}
                  >
                    {VISIT_LABELS[visit.status]}
                  </span>
                </div>
                {contact?.phone && (
                  <p className="text-sm font-medium text-zinc-500 flex items-center gap-1.5">
                    <Phone className="w-4 h-4" /> +{contact.phone}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-zinc-100 dark:border-zinc-800 transition-colors">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 mb-1 uppercase tracking-wider">
                    <CalendarIcon className="w-3.5 h-3.5 text-zinc-400" /> Fecha y Hora
                  </div>
                  <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                    {formatBusinessDateLabel(visit.visit_date || visit.scheduled_date)}
                    <br />
                    <span className="text-primary font-bold">
                      {formatBusinessDateTime(visit.visit_date || visit.scheduled_date)}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-zinc-100 dark:border-zinc-800 transition-colors">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 mb-1 uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5 text-zinc-400" /> Especialista
                  </div>
                  <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                    {staff?.name || 'Sin asignar'}
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-4">
                <div className="flex items-start gap-3 p-2 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 rounded-lg transition-colors">
                  <Tag className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      Servicio
                    </p>
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">
                      {service?.name || 'Servicio General'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-2 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 rounded-lg transition-colors">
                  <Banknote className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      Pago
                    </p>
                    <p className="font-medium text-zinc-900 dark:text-zinc-100 capitalize flex items-center gap-2">
                      {visit.payment_status}
                      {visit.price_charged ? (
                        <span className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded font-bold text-sm border border-emerald-500/20">
                          S/ {visit.price_charged}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-dark-light/50 shrink-0 space-y-2 overflow-y-auto max-h-[48dvh]">
            {(pending || attending) && (
              <p className="mb-3 text-sm text-zinc-500">
                {pending
                  ? 'Registra la llegada cuando el cliente esté en el salón. La hora de la cita no confirma asistencia.'
                  : 'Al terminar el servicio, finaliza la atención y registra el pago.'}
              </p>
            )}
            {pending && (
              <button
                className="btn btn-primary min-h-11 w-full"
                disabled={busy || future}
                onClick={() => change('arrive')}
              >
                El cliente llegó
              </button>
            )}
            {pending && future && (
              <p className="text-xs text-zinc-500">
                La cita es de otro día. Si vino hoy, reprograma la fecha.
              </p>
            )}
            {attending && (
              <Link
                className="btn btn-primary min-h-11 w-full"
                href={`/dashboard/atenciones?visit=${visit.id}&action=finish`}
              >
                Finalizar y cobrar
              </Link>
            )}
            {(pending || attending) && (
              <button
                className="btn btn-outline-secondary min-h-11 w-full"
                disabled={busy}
                onClick={() => setRescheduling(!rescheduling)}
              >
                Reprogramar
              </button>
            )}
            {rescheduling && (
              <div className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                <label htmlFor="reschedule-date" className="text-sm font-semibold">
                  Nueva fecha y hora
                </label>
                <CustomDatePicker
                  id="reschedule-date"
                  aria-label="Nueva fecha y hora"
                  enableTime
                  value={newDate}
                  onChangeDate={setNewDate}
                />
                <p className="text-xs text-zinc-500">
                  Se conserva el servicio y especialista; se comprueba que el horario no se cruce
                  con otra cita.
                </p>
                <button
                  className="btn btn-primary min-h-11 w-full"
                  disabled={busy}
                  onClick={() => change('reschedule')}
                >
                  Guardar nueva fecha
                </button>
              </div>
            )}
            {pending && (
              <button
                className="btn btn-outline-secondary min-h-11 w-full"
                disabled={busy || future}
                onClick={() => change('no_asistio')}
              >
                No asistió
              </button>
            )}
            {(pending || attending) && (
              <button
                className="btn btn-outline-secondary min-h-11 w-full"
                disabled={busy}
                onClick={() => change('cancelado')}
              >
                Cancelar cita
              </button>
            )}
            {(attending || visit.status === 'completado') && (
              <Link
                className="btn btn-outline-secondary min-h-11 w-full"
                href={`/dashboard/atenciones?visit=${visit.id}&action=extra`}
              >
                Agregar otro servicio a este cliente
              </Link>
            )}
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="w-full py-3 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-700/50 transition-colors shadow-sm min-h-[44px] flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4 text-primary" />
              Ver Perfil Completo del Cliente
            </button>
          </div>
        </div>
      </div>

      {/* Shared Client Profile Modal */}
      {contact && (
        <ClientProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          client={contact}
        />
      )}
    </>
  );
}
