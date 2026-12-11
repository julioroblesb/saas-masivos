'use client';
import { confirmAction } from '@/components/ui/confirm-action';
import { useModalFocus } from '@/hooks/useModalFocus';
import { VISIT_LABELS, ReceptionVisitList } from './ReceptionVisitList';
import { sortReceptionVisits } from '@/lib/reception-order';
import { clientIdentityOption } from '@/lib/client-identity';
import { SystemSelect } from '@/components/ui/SystemSelect';
import { SystemDateField } from '@/components/ui/SystemDateField';

import React, { useCallback, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { normalizeSearch } from '@/lib/workspace-navigation';
import { Clock, Plus, Search, CheckCircle, XCircle, Coins, Edit } from 'lucide-react';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import type { AtencionContact, AtencionService, AtencionStaff, AtencionVisit } from './types';
import {
  completeVisitInState,
  updateVisitStatusInState,
  applyPaymentToVisitState,
  editVisitInState,
  insertVisitInState,
} from './visit-state';
import {
  checkInVisitAction,
  createHistoricalVisitAction,
  addPaymentAction,
  completeAndPayVisitAction,
  createVisitAction,
  editVisitAction,
  updateVisitStatusAction,
} from './actions';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { CustomDatePicker } from '@/components/ui/CustomDatePicker';
import { formatBusinessDateKey } from '@/lib/business-date';

import {
  createPaymentDraft as baseCreatePaymentDraft,
  type PaymentMode,
  PaymentCaptureFields,
  type PaymentDraft,
  requiresOperationReference,
} from '@/components/payments/PaymentCaptureFields';

const MySwal = withReactContent(Swal);

interface AtencionesManagerProps {
  services: AtencionService[];
  initialVisits: AtencionVisit[];
  contacts: AtencionContact[];
  staffList: AtencionStaff[];
  paymentMethods: string[];
  currentStartDate?: string;
  currentEndDate?: string;
  historyTotal: number;
  initialHistoryPage: number;
  initialHistoryPageSize: number;
  initialTab: 'activas' | 'historial';
  focusVisitId?: string;
  focusAction?: string;
  visitCounts: {
    active: number;
    total: number;
    upcoming: number;
  };
}

export function AtencionesManager({
  services: propServices,
  initialVisits,
  contacts: propContacts,
  staffList,
  paymentMethods,
  currentStartDate,
  currentEndDate,
  historyTotal,
  initialHistoryPage,
  initialHistoryPageSize,
  initialTab,
  visitCounts,
  focusVisitId,
  focusAction,
}: AtencionesManagerProps) {
  const createPaymentDraft = (amount: number, mode: PaymentMode = 'full', date = new Date()) =>
    baseCreatePaymentDraft(amount, mode, date, paymentMethods);
  const router = useRouter();
  const [isNavigating, startTransition] = useTransition();

  const [visits, setVisits] = useState<AtencionVisit[]>(initialVisits);
  const services = propServices;
  const contacts = propContacts;
  const [previousVisits, setPreviousVisits] = useState(initialVisits);
  if (previousVisits !== initialVisits) {
    setPreviousVisits(initialVisits);
    setVisits(initialVisits);
  }
  const focusedVisit = initialVisits.find((visit) => visit.id === focusVisitId);
  const [visitIntent, setVisitIntent] = useState<'present' | 'scheduled'>('present');

  const [activeTab, setActiveTab] = useState<'activas' | 'proximas' | 'historial'>(initialTab);
  const [search, setSearch] = useState('');
  const pageSize = initialHistoryPageSize;
  const currentPage = initialHistoryPage;

  const navigateHistoryPage = (page: number, size = pageSize) => {
    const params = new URLSearchParams();
    if (currentStartDate) params.set('startDate', currentStartDate);
    if (currentEndDate) params.set('endDate', currentEndDate);
    params.set('view', 'historial');
    params.set('historyPage', String(Math.max(1, page)));
    params.set('historyPageSize', String(size));
    startTransition(() => router.replace(`/dashboard/atenciones?${params.toString()}`));
  };

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(focusAction === 'extra' && Boolean(focusedVisit));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showNewPatient, setShowNewPatient] = useState(false);

  // New visit form
  const [form, setForm] = useState({
    contact_id: focusAction === 'extra' ? focusedVisit?.contact_id || '' : '',
    service_id: '',
    staff_id: '',
    scheduled_date: new Date().toISOString(),
    price_charged: 0,
    notes: '',
  });

  const [newPatient, setNewPatient] = useState({
    name: '',
    phone: '',
  });

  // Past Date Confirmation Modal
  const [isPastOutcomeModalOpen, setIsPastOutcomeModalOpen] = useState(false);
  const [pastOutcome, setPastOutcome] = useState<{
    status: 'completado' | 'cancelado' | 'no_asistio';
    payment: PaymentDraft;
    debtDueDate: string;
    notes: string;
  }>({
    status: 'completado',
    payment: createPaymentDraft(0, 'none'),
    debtDueDate: '',
    notes: '',
  });

  // Complete / Pay Modal
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(
    focusAction === 'finish' && Boolean(focusedVisit),
  );
  const [selectedVisit, setSelectedVisit] = useState<AtencionVisit | null>(
    focusAction === 'finish' ? (focusedVisit ?? null) : null,
  );
  const [completeError, setCompleteError] = useState('');
  const [completeForm, setCompleteForm] = useState({
    payment: createPaymentDraft(
      Math.max(
        0,
        Number(focusedVisit?.price_charged || 0) - Number(focusedVisit?.amount_paid || 0),
      ),
    ),
    debt_due_date: '',
    notes: '',
  });

  // Payment (Abono) Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentVisit, setPaymentVisit] = useState<AtencionVisit | null>(null);
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft>(() => createPaymentDraft(0));

  // Edit Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(
    focusAction === 'reschedule' && Boolean(focusedVisit),
  );
  const pastRef = useRef<HTMLDivElement>(null),
    paymentRef = useRef<HTMLDivElement>(null);
  const completeRef = useRef<HTMLDivElement>(null),
    newRef = useRef<HTMLDivElement>(null),
    editRef = useRef<HTMLDivElement>(null);
  const closePast = useCallback(() => setIsPastOutcomeModalOpen(false), []);
  const closePayment = useCallback(() => setIsPaymentModalOpen(false), []);
  useModalFocus(isPastOutcomeModalOpen && !isSubmitting, pastRef, closePast);
  useModalFocus(isPaymentModalOpen && !isSubmitting, paymentRef, closePayment);
  const closeComplete = useCallback(() => setIsCompleteModalOpen(false), []);
  const closeNew = useCallback(() => setIsModalOpen(false), []);
  const closeEdit = useCallback(() => setIsEditModalOpen(false), []);
  useModalFocus(isCompleteModalOpen && !isSubmitting, completeRef, closeComplete);
  useModalFocus(isModalOpen && !isPastOutcomeModalOpen && !isSubmitting, newRef, closeNew);
  useModalFocus(isEditModalOpen && !isSubmitting, editRef, closeEdit);
  const [historyStart, setHistoryStart] = useState(currentStartDate || '');
  const [historyEnd, setHistoryEnd] = useState(currentEndDate || '');
  const applyHistoryDates = () => {
    if (historyStart && historyEnd && historyStart > historyEnd) {
      toast.error('La fecha inicial debe ser anterior a la final.');
      return;
    }
    const params = new URLSearchParams({ view: 'historial' });
    if (historyStart) params.set('startDate', historyStart);
    if (historyEnd) params.set('endDate', historyEnd);
    startTransition(() => router.replace(`/dashboard/atenciones?${params}`));
  };
  const [editForm, setEditForm] = useState({
    id: focusedVisit?.id || '',
    service_id: focusedVisit?.service_id || '',
    staff_id: focusedVisit?.staff_id || '',
    scheduled_date: focusedVisit?.visit_date || '',
    price_charged: focusedVisit?.price_charged || 0,
    status: focusedVisit?.status || 'agendado',
    notes: focusedVisit?.notes || '',
  });

  const handleOpenModal = () => {
    setForm({
      contact_id: '',
      service_id: services[0]?.id || '',
      staff_id: '',
      scheduled_date: new Date().toISOString(),
      price_charged: services[0]?.price || 0,
      notes: '',
    });
    setVisitIntent('present');
    setShowNewPatient(false);
    setNewPatient({ name: '', phone: '' });
    setIsModalOpen(true);
  };

  const handleServiceChange = (serviceId: string) => {
    const s = services.find((x) => x.id === serviceId);
    setForm((prev) => ({
      ...prev,
      service_id: serviceId,
      price_charged: s ? (s.promo_price ?? s.price) : 0,
    }));
  };

  const handlePriceBlur = () => {
    const s = services.find((x) => x.id === form.service_id);
    if (s && s.promo_price && form.price_charged < s.promo_price) {
      toast.error(`El precio no puede ser menor al precio promocional (S/ ${s.promo_price})`);
      setForm((prev) => ({ ...prev, price_charged: s.promo_price as number }));
    }
  };

  // Submit NEW visit
  const handleSubmit = async () => {
    if (
      (!form.contact_id && !showNewPatient) ||
      (showNewPatient && (!newPatient.name || !newPatient.phone)) ||
      !form.service_id ||
      !form.scheduled_date
    ) {
      toast.error('Por favor completa los campos requeridos (Cliente, Servicio, Fecha).');
      return;
    }

    const effectiveDate =
      visitIntent === 'present' ? new Date().toISOString() : form.scheduled_date;
    const selectedTime = new Date(effectiveDate).getTime();
    const nowTime = new Date().getTime();

    // Check if selected date is in the past (Problema 6)
    if (selectedTime < nowTime - 60000) {
      MySwal.fire({
        title: 'Fecha u Hora Pasada',
        html: `La fecha y hora seleccionadas ya pasaron.<br/><br/>¿Deseas registrar esta atención directamente en el <strong>historial</strong>?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Registrar en historial',
        cancelButtonText: 'Corregir fecha',
        customClass: {
          confirmButton: 'btn btn-primary',
          cancelButton: 'btn btn-outline-secondary',
        },
      }).then((result) => {
        if (result.isConfirmed) {
          setPastOutcome({
            status: 'completado',
            payment: createPaymentDraft(form.price_charged, 'full', new Date(form.scheduled_date)),
            debtDueDate: '',
            notes: form.notes,
          });
          setIsPastOutcomeModalOpen(true);
        }
      });
      return;
    }

    const computedStatus = visitIntent === 'present' ? 'en_curso' : 'agendado';

    setIsSubmitting(true);
    const res = await createVisitAction({
      contact_id: !showNewPatient ? form.contact_id : undefined,
      new_contact: showNewPatient ? newPatient : undefined,
      service_id: form.service_id,
      scheduled_date: effectiveDate,
      status: computedStatus,
      price_charged: form.price_charged,
      notes: form.notes,
      staff_id: form.staff_id || undefined,
    });

    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Atención registrada exitosamente');
      setIsModalOpen(false);
      if (res.data) {
        const c = contacts.find((x) => x.id === res.data.contact_id) || {
          id: res.data.contact_id,
          name: showNewPatient ? newPatient.name : selectedContact?.name || 'Cliente',
          phone: showNewPatient ? newPatient.phone : selectedContact?.phone || '',
        };
        const s = services.find((x) => x.id === res.data.service_id);
        const newVisit: AtencionVisit = {
          ...res.data,
          contact_name: c.name,
          contact_phone: c.phone,
          service_name: s?.name || 'Servicio',
          amount_paid: 0,
          crm_marketing_contacts: c,
        };
        setVisits((prev) => insertVisitInState(prev, newVisit));
      }
      startTransition(() => {
        router.refresh();
      });
    }
    setIsSubmitting(false);
  };

  // Submit PAST Visit directly into History (Problema 6)
  const handlePastOutcomeSubmit = async () => {
    setIsSubmitting(true);

    const historicalPayload = {
      contact_id: !showNewPatient ? form.contact_id : undefined,
      new_contact: showNewPatient ? newPatient : undefined,
      service_id: form.service_id,
      scheduled_date: form.scheduled_date,
      status: pastOutcome.status,
      price_charged: form.price_charged,
      notes: pastOutcome.notes || form.notes,
      staff_id: form.staff_id || undefined,
    };
    const res =
      pastOutcome.status === 'completado'
        ? await createHistoricalVisitAction(historicalPayload, {
            idempotency_key: pastOutcome.payment.idempotencyKey,
            payment_method:
              pastOutcome.payment.mode === 'none' ? undefined : pastOutcome.payment.method,
            payment_date:
              pastOutcome.payment.mode === 'none'
                ? undefined
                : new Date(pastOutcome.payment.paidAt).toISOString(),
            operation_reference: pastOutcome.payment.operationReference || undefined,
            is_credit: pastOutcome.payment.mode !== 'full',
            initial_payment: pastOutcome.payment.mode === 'none' ? 0 : pastOutcome.payment.amount,
            debt_due_date: pastOutcome.debtDueDate || undefined,
            notes: pastOutcome.notes,
          })
        : await createVisitAction(historicalPayload);

    if (res.error || !res.data) {
      toast.error(res.error || 'Error registrando atención en historial');
      setIsSubmitting(false);
      return;
    }

    const addedAmount =
      pastOutcome.status === 'completado' && pastOutcome.payment.mode !== 'none'
        ? pastOutcome.payment.amount
        : 0;
    toast.success('Atención histórica y pago registrados');

    const c = contacts.find((x) => x.id === res.data.contact_id) || {
      id: res.data.contact_id,
      name: showNewPatient ? newPatient.name : selectedContact?.name || 'Cliente',
      phone: showNewPatient ? newPatient.phone : selectedContact?.phone || '',
    };
    const s = services.find((x) => x.id === res.data.service_id);
    const newVisit: AtencionVisit = {
      ...res.data,
      status: pastOutcome.status as AtencionVisit['status'],
      contact_name: c.name,
      contact_phone: c.phone,
      service_name: s?.name || 'Servicio',
      amount_paid: addedAmount,
      completed_at: pastOutcome.status === 'completado' ? new Date().toISOString() : undefined,
      crm_marketing_contacts: c,
    };
    setVisits((prev) => insertVisitInState(prev, newVisit));

    setIsPastOutcomeModalOpen(false);
    setIsModalOpen(false);
    startTransition(() => {
      router.refresh();
    });
    setIsSubmitting(false);
  };

  // Update Status (Complete / Cancel / No Asistio)
  const handleUpdateStatus = async (
    visitId: string,
    status: 'completado' | 'cancelado' | 'no_asistio',
  ) => {
    if (status === 'completado') {
      const v = visits.find((x) => x.id === visitId);
      if (v) {
        setSelectedVisit(v);
        const total = v.price_charged ?? 0;
        const alreadyPaid = v.amount_paid ?? 0;
        const remaining = Math.max(0, total - alreadyPaid);

        setCompleteForm({
          payment: createPaymentDraft(remaining),
          debt_due_date: '',
          notes: v.notes || '',
        });
        setIsCompleteModalOpen(true);
      }
      return;
    }

    setIsSubmitting(true);
    const res = await updateVisitStatusAction(visitId, status);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Estado actualizado correctamente');
      setVisits((prev) => updateVisitStatusInState(prev, visitId, status));
      startTransition(() => {
        router.refresh();
      });
    }
    setIsSubmitting(false);
  };

  // Submit Completion & Payment
  const handleCompleteSubmit = async () => {
    if (!selectedVisit) return;

    const total = selectedVisit.price_charged ?? 0;
    const alreadyPaid = selectedVisit.amount_paid ?? 0;
    const remaining = Math.max(0, total - alreadyPaid);

    const draft = completeForm.payment;
    setCompleteError('');
    if (draft.mode !== 'full' && !completeForm.debt_due_date) {
      setCompleteError('Selecciona la fecha de cobro del saldo pendiente.');
      return;
    }
    if (draft.amount > remaining) {
      toast.error(
        `El monto a cobrar (S/${draft.amount}) no puede superar el saldo restante (S/${remaining}).`,
      );
      return;
    }

    if (
      draft.mode !== 'none' &&
      requiresOperationReference(draft.method) &&
      draft.operationReference.trim().length < 3
    ) {
      toast.error('Ingresa el número de operación.');
      return;
    }
    if (
      draft.mode === 'partial' &&
      (!completeForm.debt_due_date || draft.amount <= 0 || draft.amount >= remaining)
    ) {
      toast.error('Para un abono parcial, ingresa un monto menor al saldo y una fecha límite.');
      return;
    }

    setIsSubmitting(true);

    const res = await completeAndPayVisitAction(selectedVisit.id, {
      idempotency_key: draft.idempotencyKey,
      initial_payment: draft.mode === 'none' ? 0 : draft.amount,
      payment_method: draft.mode === 'none' ? undefined : draft.method,
      payment_date: draft.mode === 'none' ? undefined : new Date(draft.paidAt).toISOString(),
      operation_reference: draft.operationReference || undefined,
      is_credit: draft.mode !== 'full',
      debt_due_date: draft.mode !== 'full' ? completeForm.debt_due_date : undefined,
      notes: completeForm.notes,
    });
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Atención completada y pago registrado');
      setIsCompleteModalOpen(false);

      const serverTotalPaid = Number(
        res.data?.total_paid ?? alreadyPaid + (draft.mode === 'none' ? 0 : draft.amount),
      );
      const serverPaymentStatus =
        res.data?.payment_status || (serverTotalPaid >= total ? 'pagado' : 'parcial');

      setVisits((prev) =>
        completeVisitInState(
          prev,
          selectedVisit.id,
          serverTotalPaid,
          serverPaymentStatus,
          undefined,
          res.data?.payment || null,
        ),
      );
      setSelectedVisit(null);
      startTransition(() => {
        router.refresh();
      });
    }
    setIsSubmitting(false);
  };

  // Submit Payment Abono (Problema 4)
  const handleAddPaymentSubmit = async () => {
    if (!paymentVisit || paymentDraft.amount <= 0) {
      toast.error('Ingresa un monto válido para el abono.');
      return;
    }

    const total = paymentVisit.price_charged ?? 0;
    const alreadyPaid = paymentVisit.amount_paid ?? 0;
    const remaining = Math.max(0, total - alreadyPaid);

    if (paymentDraft.amount > remaining) {
      toast.error(
        `El abono (S/${paymentDraft.amount}) no puede superar el saldo restante (S/${remaining}).`,
      );
      return;
    }

    if (
      requiresOperationReference(paymentDraft.method) &&
      paymentDraft.operationReference.trim().length < 3
    ) {
      toast.error('Ingresa el número de operación.');
      return;
    }

    setIsSubmitting(true);
    const res = await addPaymentAction(paymentVisit.id, {
      idempotency_key: paymentDraft.idempotencyKey,
      amount: paymentDraft.amount,
      payment_method: paymentDraft.method as
        'efectivo' | 'yape' | 'plin' | 'transferencia' | 'tarjeta',
      payment_date: new Date(paymentDraft.paidAt).toISOString(),
      operation_reference: paymentDraft.operationReference || undefined,
    });
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Abono registrado exitosamente');
      setIsPaymentModalOpen(false);

      const serverTotalPaid = Number(res.data?.total_paid ?? alreadyPaid + paymentDraft.amount);
      const serverPaymentStatus =
        res.data?.payment_status || (serverTotalPaid >= total ? 'pagado' : 'parcial');

      setVisits((prev) =>
        applyPaymentToVisitState(
          prev,
          paymentVisit.id,
          serverTotalPaid,
          serverPaymentStatus,
          res.data?.payment || null,
        ),
      );
      setPaymentVisit(null);
      startTransition(() => {
        router.refresh();
      });
    }
    setIsSubmitting(false);
  };

  // Edit Visit Click
  const handleEditClick = (v: AtencionVisit) => {
    setEditForm({
      id: v.id,
      service_id: v.service_id || '',
      staff_id: v.staff_id || '',
      scheduled_date: v.visit_date || v.scheduled_date || '',
      price_charged: v.price_charged || 0,
      status: v.status,
      notes: v.notes || '',
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async () => {
    if (!editForm.id || !editForm.service_id || !editForm.scheduled_date) {
      toast.error('Completa los campos requeridos');
      return;
    }

    setIsSubmitting(true);
    const editedOriginal = visits.find((visit) => visit.id === editForm.id);
    const nextStatus =
      editedOriginal &&
      ['agendado', 'en_curso'].includes(editedOriginal.status) &&
      editForm.scheduled_date !== editedOriginal.visit_date
        ? 'agendado'
        : editForm.status;
    const res = await editVisitAction(editForm.id, {
      service_id: editForm.service_id,
      staff_id: editForm.staff_id || undefined,
      scheduled_date: editForm.scheduled_date,
      price_charged: editForm.price_charged,
      status: nextStatus,
      notes: editForm.notes,
    });

    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Atención actualizada exitosamente');
      setIsEditModalOpen(false);
      const s = services.find((x) => x.id === editForm.service_id);
      setVisits((prev) =>
        editVisitInState(prev, {
          id: editForm.id,
          service_id: editForm.service_id,
          service_name: s?.name,
          staff_id: editForm.staff_id,
          scheduled_date: editForm.scheduled_date,
          price_charged: editForm.price_charged,
          status: nextStatus as AtencionVisit['status'],
          notes: editForm.notes,
        }),
      );
      startTransition(() => {
        router.refresh();
      });
    }
    setIsSubmitting(false);
  };

  // Filtered visits
  const filteredVisits = useMemo(() => {
    if (!search) return visits;
    return visits.filter(
      (v) =>
        normalizeSearch(v.contact_name || '').includes(normalizeSearch(search)) ||
        normalizeSearch(v.service_name || '').includes(normalizeSearch(search)) ||
        v.contact_phone?.includes(search) ||
        v.crm_marketing_contacts?.document_number?.includes(search),
    );
  }, [search, visits]);

  const today = formatBusinessDateKey(new Date());
  const receptionVisits = sortReceptionVisits(
    filteredVisits.filter(
      (visit) =>
        visit.status === 'en_curso' ||
        (visit.status === 'agendado' && formatBusinessDateKey(visit.visit_date) <= today),
    ),
    today,
  );
  const futureVisits = filteredVisits.filter(
    (visit) => visit.status === 'agendado' && formatBusinessDateKey(visit.visit_date) > today,
  );
  const historyVisits = filteredVisits.filter((visit) =>
    ['completado', 'cancelado', 'no_asistio'].includes(visit.status),
  );
  const totalPages = Math.max(1, Math.ceil(historyTotal / pageSize));
  const handleArrival = async (visit: AtencionVisit) => {
    setIsSubmitting(true);
    try {
      const result = await checkInVisitAction(visit.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setVisits((previous) => updateVisitStatusInState(previous, visit.id, 'en_curso'));
      toast.success('Llegada registrada. Ya puedes finalizar y cobrar cuando termine el servicio.');
      startTransition(() => router.refresh());
    } finally {
      setIsSubmitting(false);
    }
  };
  const handleExtraService = (visit: AtencionVisit) => {
    handleOpenModal();
    setForm((previous) => ({
      ...previous,
      contact_id: visit.contact_id,
      service_id: '',
      price_charged: 0,
    }));
  };
  const confirmOutcome = async (visit: AtencionVisit, status: 'no_asistio' | 'cancelado') => {
    const confirmed = await confirmAction(
      `${visit.contact_name || 'Cliente'} · ${visit.service_name || 'Servicio'}. Se conservará en el historial.`,
      status === 'no_asistio' ? '¿El cliente no asistió?' : '¿Cancelar esta cita?',
    );
    if (confirmed) await handleUpdateStatus(visit.id, status);
  };

  const selectedContact = contacts.find((c) => c.id === form.contact_id);
  const selectedService = services.find((s) => s.id === form.service_id);
  const selectedEditService = services.find((s) => s.id === editForm.service_id);

  return (
    <div className="flex h-full flex-col space-y-4">
      <dl className="reception-stats">
        <div>
          <dt>Total de atenciones</dt>
          <dd>{visitCounts.total}</dd>
        </div>
        <div>
          <dt>En atención</dt>
          <dd>{visitCounts.active}</dd>
        </div>
        <div>
          <dt>Próximas citas</dt>
          <dd>{visitCounts.upcoming}</dd>
        </div>
      </dl>

      {/* Control Bar & Tabs */}
      <div className="flex flex-col gap-3 bg-white dark:bg-dark p-3 rounded-xl border border-black-light dark:border-dark-light">
        <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg w-full">
          <button
            onClick={() => setActiveTab('activas')}
            className={`px-3 py-2.5 rounded-xl font-semibold text-sm transition-all min-h-[44px] flex items-center justify-center flex-1 sm:flex-initial ${
              activeTab === 'activas'
                ? 'bg-white dark:bg-dark text-primary shadow-sm'
                : 'text-zinc-500 hover:text-black dark:hover:text-white'
            }`}
          >
            Recepción
          </button>
          <button
            onClick={() => setActiveTab('proximas')}
            className={`px-3 py-2.5 rounded-xl font-semibold text-sm transition-all min-h-[44px] flex items-center justify-center flex-1 sm:flex-initial ${
              activeTab === 'proximas'
                ? 'bg-white dark:bg-dark text-primary shadow-sm'
                : 'text-zinc-500 hover:text-black dark:hover:text-white'
            }`}
          >
            Próximas ({visitCounts.upcoming})
          </button>
          <button
            onClick={() => setActiveTab('historial')}
            className={`px-3 py-2.5 rounded-xl font-semibold text-sm transition-all min-h-[44px] flex items-center justify-center flex-1 sm:flex-initial ${
              activeTab === 'historial'
                ? 'bg-white dark:bg-dark text-primary shadow-sm'
                : 'text-zinc-500 hover:text-black dark:hover:text-white'
            }`}
          >
            Historial ({historyTotal})
          </button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 w-4 h-4" />
            <input
              type="text"
              aria-label="Buscar atenciones"
              placeholder={
                activeTab === 'historial'
                  ? 'Buscar en esta página...'
                  : 'Nombre, DNI, celular o servicio...'
              }
              className="form-input pl-10 pr-10 rounded-xl border-black-light dark:border-dark-light text-sm w-full bg-zinc-50 dark:bg-zinc-900"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Limpiar búsqueda de atenciones"
                className="absolute right-0 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center text-muted max-lg:h-11 max-lg:w-11"
                onClick={() => setSearch('')}
              >
                <XCircle size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            onClick={handleOpenModal}
            aria-label="Nueva Atención"
            className="btn btn-primary rounded-xl px-5 gap-2 font-bold min-h-[44px] flex items-center justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="sm:hidden">Nueva</span>
            <span className="hidden sm:inline">Nueva Atención</span>
          </button>
        </div>
      </div>

      <section
        aria-label={activeTab === 'historial' ? 'Historial de atenciones' : 'Recepción del salón'}
        className="space-y-4"
      >
        {activeTab !== 'historial' && (
          <details className="reception-guide">
            <summary>Cómo registrar una atención</summary>
            <p>
              <strong>1. Recibe al cliente</strong> → <strong>2. Presta el servicio</strong> →{' '}
              <strong>3. Finaliza y registra el pago.</strong>
            </p>
            <p>
              La hora reservada no confirma la llegada. Si cambia el plan, reprograma, cancela o
              registra que no asistió.
            </p>
          </details>
        )}
        {activeTab === 'historial' && (
          <div className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:grid-cols-[1fr_1fr_auto] dark:border-zinc-800 dark:bg-dark">
            <div>
              <label htmlFor="history-start" className="mb-1 block text-sm font-semibold">
                Desde
              </label>
              <SystemDateField
                id="history-start"
                type="date"
                aria-label="Historial desde"
                value={historyStart}
                onChange={(event) => setHistoryStart(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="history-end" className="mb-1 block text-sm font-semibold">
                Hasta
              </label>
              <SystemDateField
                id="history-end"
                type="date"
                aria-label="Historial hasta"
                value={historyEnd}
                onChange={(event) => setHistoryEnd(event.target.value)}
              />
            </div>
            <button
              className="btn btn-outline-primary min-h-11 self-end"
              onClick={applyHistoryDates}
            >
              Aplicar fechas
            </button>
          </div>
        )}
        <ReceptionVisitList
          visits={
            activeTab === 'activas'
              ? receptionVisits
              : activeTab === 'proximas'
                ? futureVisits
                : historyVisits
          }
          history={activeTab === 'historial'}
          upcoming={activeTab === 'proximas'}
          searching={Boolean(search.trim())}
          busy={isSubmitting}
          onArrive={handleArrival}
          onFinish={(visit) => handleUpdateStatus(visit.id, 'completado')}
          onEdit={handleEditClick}
          onOutcome={confirmOutcome}
          onExtra={handleExtraService}
          onPay={(visit) => {
            setPaymentVisit(visit);
            setPaymentDraft(
              createPaymentDraft(
                Math.max(0, Number(visit.price_charged || 0) - Number(visit.amount_paid || 0)),
              ),
            );
            setIsPaymentModalOpen(true);
          }}
        />
        {activeTab === 'historial' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="max-w-48">
              <SystemSelect
                aria-label="Atenciones por página"
                value={pageSize}
                onChange={(event) => navigateHistoryPage(1, Number(event.target.value))}
              >
                <option value={10}>10 por página</option>
                <option value={25}>25 por página</option>
                <option value={50}>50 por página</option>
              </SystemSelect>
            </div>
            <div className="flex items-center gap-3">
              <button
                className="btn btn-outline-secondary min-h-11"
                disabled={currentPage <= 1 || isNavigating}
                onClick={() => navigateHistoryPage(currentPage - 1)}
              >
                Anterior
              </button>
              <span className="text-sm">
                Página {currentPage} de {totalPages}
              </span>
              <button
                className="btn btn-outline-secondary min-h-11"
                disabled={currentPage >= totalPages || isNavigating}
                onClick={() => navigateHistoryPage(currentPage + 1)}
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal - Nueva Atención */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 py-4 sm:py-6 bg-black/40 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-300">
          <div
            ref={newRef}
            role="dialog"
            aria-modal="true"
            aria-label="Registrar nueva atención"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between p-6 border-b border-black-light dark:border-dark-light shrink-0">
              <h3 className="text-xl font-bold tracking-tight text-black dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary" /> Registrar Nueva Atención
              </h3>
              <button
                type="button"
                aria-label="Cerrar nueva atención"
                className="workspace-dialog-close"
                onClick={() => setIsModalOpen(false)}
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 min-h-0 overflow-y-auto">
              <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900">
                <p className="mb-2 text-sm font-semibold">¿El cliente está en el salón?</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-pressed={visitIntent === 'present'}
                    className={`btn min-h-11 flex-1 ${visitIntent === 'present' ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => {
                      setVisitIntent('present');
                      setForm((previous) => ({
                        ...previous,
                        scheduled_date: new Date().toISOString(),
                      }));
                    }}
                  >
                    Sí, atender ahora
                  </button>
                  <button
                    type="button"
                    aria-pressed={visitIntent === 'scheduled'}
                    className={`btn min-h-11 flex-1 ${visitIntent === 'scheduled' ? 'btn-primary' : 'btn-outline-secondary'}`}
                    onClick={() => setVisitIntent('scheduled')}
                  >
                    Agendar para después
                  </button>
                </div>
                <p className="mt-2 text-xs text-zinc-500">
                  Un servicio por atención. Puedes agregar otra atención al mismo cliente.
                </p>
              </div>
              {/* Toggle Cliente Existente vs Nuevo */}
              <div className="flex gap-2 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-xl">
                <button
                  type="button"
                  onClick={() => setShowNewPatient(false)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all min-h-[44px] ${
                    !showNewPatient
                      ? 'bg-white dark:bg-dark text-primary shadow-sm'
                      : 'text-zinc-500'
                  }`}
                >
                  Cliente Existente
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewPatient(true)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all min-h-[44px] ${
                    showNewPatient
                      ? 'bg-white dark:bg-dark text-primary shadow-sm'
                      : 'text-zinc-500'
                  }`}
                >
                  Nuevo Cliente
                </button>
              </div>

              {!showNewPatient ? (
                <div>
                  <label
                    htmlFor="attention-field-1"
                    className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                  >
                    Seleccionar Cliente *
                  </label>
                  <CustomSelect
                    inputId="attention-field-1"
                    options={contacts
                      .filter((c): c is AtencionContact & { id: string } => Boolean(c.id))
                      .map(clientIdentityOption)}
                    value={selectedContact ? clientIdentityOption(selectedContact) : null}
                    onChange={(sel) =>
                      setForm((prev) => ({ ...prev, contact_id: sel?.value || '' }))
                    }
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="attention-field-2"
                      className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                    >
                      Nombre *
                    </label>
                    <input
                      id="attention-field-2"
                      type="text"
                      placeholder="Ej: María Pérez"
                      className="form-input rounded-xl border-black-light dark:border-dark-light text-sm"
                      value={newPatient.name}
                      onChange={(e) => setNewPatient({ ...newPatient, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="attention-field-3"
                      className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                    >
                      Teléfono *
                    </label>
                    <input
                      id="attention-field-3"
                      type="text"
                      placeholder="Ej: 987 654 321"
                      className="form-input rounded-xl border-black-light dark:border-dark-light text-sm"
                      value={newPatient.phone}
                      onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="attention-field-4"
                    className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                  >
                    Servicio *
                  </label>
                  <CustomSelect
                    inputId="attention-field-4"
                    options={services.map((s) => ({
                      value: s.id,
                      label: `${s.name} - S/ ${s.price}`,
                    }))}
                    value={
                      selectedService
                        ? {
                            value: selectedService.id,
                            label: `${selectedService.name} - S/ ${selectedService.price}`,
                          }
                        : null
                    }
                    onChange={(sel) => handleServiceChange(sel?.value || '')}
                  />
                </div>

                <div>
                  <label
                    htmlFor="attention-field-5"
                    className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                  >
                    Especialista
                  </label>
                  <CustomSelect
                    inputId="attention-field-5"
                    options={[
                      { value: '', label: 'Sin asignar' },
                      ...staffList.map((st) => ({ value: st.id, label: st.name })),
                    ]}
                    value={
                      form.staff_id
                        ? {
                            value: form.staff_id,
                            label:
                              staffList.find((s) => s.id === form.staff_id)?.name || 'Sin asignar',
                          }
                        : { value: '', label: 'Sin asignar' }
                    }
                    onChange={(sel) => setForm((prev) => ({ ...prev, staff_id: sel?.value || '' }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="attention-field-6"
                    className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                  >
                    Fecha y Hora *
                  </label>
                  <CustomDatePicker
                    id="attention-field-6"
                    enableTime
                    aria-label="Fecha y hora de la atención"
                    disabled={visitIntent === 'present'}
                    value={form.scheduled_date}
                    onChangeDate={(dateStr) =>
                      setForm((prev) => ({ ...prev, scheduled_date: dateStr }))
                    }
                  />
                </div>

                <div>
                  <label
                    htmlFor="attention-field-7"
                    className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                  >
                    Precio Cobrado (S/)
                  </label>
                  <input
                    id="attention-field-7"
                    type="number"
                    min={0}
                    className="form-input rounded-xl border-black-light dark:border-dark-light text-sm"
                    value={form.price_charged}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, price_charged: Number(e.target.value) }))
                    }
                    onBlur={handlePriceBlur}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="attention-field-8"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Notas de la atención
                </label>
                <textarea
                  id="attention-field-8"
                  rows={2}
                  placeholder="Detalles o requerimientos especiales..."
                  className="form-textarea rounded-xl border-black-light dark:border-dark-light text-sm w-full"
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
            </div>

            <div className="p-4 bg-zinc-50 dark:bg-zinc-900 border-t border-black-light dark:border-dark-light flex justify-end gap-3 shrink-0">
              <button
                type="button"
                className="btn btn-outline-danger rounded-xl px-6 min-h-[44px]"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary rounded-xl px-8 min-h-[44px]"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Guardando...'
                  : visitIntent === 'present'
                    ? 'Guardar Atención'
                    : 'Guardar Cita'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal - Confirmación de Registro Histórico para Fecha Pasada (Problema 6) */}
      {isPastOutcomeModalOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
          <div
            ref={pastRef}
            role="dialog"
            aria-modal="true"
            aria-label="Registrar atención histórica"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b border-black-light dark:border-dark-light pb-4">
              <h3 className="text-lg font-bold text-black dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-500" /> Registrar en Historial
              </h3>
              <button
                type="button"
                aria-label="Cerrar registro histórico"
                onClick={() => setIsPastOutcomeModalOpen(false)}
                className="workspace-dialog-close"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Como la fecha seleccionada ya pasó, define el resultado final para guardarla
              directamente en el <strong>historial</strong>:
            </p>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="attention-field-9"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Resultado de la Atención
                </label>
                <SystemSelect
                  id="attention-field-9"
                  className="form-select rounded-xl border-black-light dark:border-dark-light text-sm w-full bg-white dark:bg-dark"
                  value={pastOutcome.status}
                  onChange={(e) =>
                    setPastOutcome((prev) => ({
                      ...prev,
                      status: e.target.value as 'completado' | 'cancelado' | 'no_asistio',
                    }))
                  }
                >
                  <option value="completado">Completada</option>
                  <option value="cancelado">Cancelada</option>
                  <option value="no_asistio">No Asistió</option>
                </SystemSelect>
              </div>

              {pastOutcome.status === 'completado' && (
                <div className="space-y-4 rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-900">
                  <PaymentCaptureFields
                    draft={pastOutcome.payment}
                    remaining={form.price_charged}
                    allowedMethods={paymentMethods}
                    allowNoPayment
                    onChange={(payment) => setPastOutcome((previous) => ({ ...previous, payment }))}
                  />
                  {pastOutcome.payment.mode !== 'full' && (
                    <div>
                      <label
                        htmlFor="historical-debt-date"
                        className="mb-2 block text-sm font-semibold"
                      >
                        Fecha de cobro del saldo *
                      </label>
                      <SystemDateField
                        id="historical-debt-date"
                        aria-label="Fecha de cobro del saldo"
                        type="date"
                        value={pastOutcome.debtDueDate}
                        onChange={(event) =>
                          setPastOutcome((previous) => ({
                            ...previous,
                            debtDueDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-black-light dark:border-dark-light">
              <button
                type="button"
                className="btn btn-outline-danger rounded-xl px-4 min-h-[44px]"
                onClick={() => setIsPastOutcomeModalOpen(false)}
              >
                Corregir Fecha
              </button>
              <button
                type="button"
                className="btn btn-primary rounded-xl px-6 min-h-[44px]"
                onClick={handlePastOutcomeSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Guardando...' : 'Guardar en Historial'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal - Registrar Abono (Problema 4) */}
      {isPaymentModalOpen && paymentVisit && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div
            ref={paymentRef}
            role="dialog"
            aria-modal="true"
            aria-label="Registrar abono"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b border-black-light dark:border-dark-light pb-3">
              <h3 className="text-lg font-bold text-black dark:text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-emerald-500" /> Registrar Abono de Pago
              </h3>
              <button
                type="button"
                aria-label="Cerrar registro de abono"
                onClick={() => setIsPaymentModalOpen(false)}
                className="workspace-dialog-close"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-zinc-500 space-y-1">
              <div>
                Cliente:{' '}
                <strong className="text-black dark:text-white">{paymentVisit.contact_name}</strong>
              </div>
              <div>
                Servicio:{' '}
                <strong className="text-black dark:text-white">{paymentVisit.service_name}</strong>
              </div>
              <div>
                Saldo Deuda Actual:{' '}
                <strong className="text-danger font-bold">
                  S/{' '}
                  {Math.max(0, (paymentVisit.price_charged || 0) - (paymentVisit.amount_paid || 0))}
                </strong>
              </div>
            </div>

            <PaymentCaptureFields
              allowedMethods={paymentMethods}
              draft={paymentDraft}
              onChange={setPaymentDraft}
              remaining={Math.max(
                0,
                (paymentVisit.price_charged || 0) - (paymentVisit.amount_paid || 0),
              )}
            />
            <div className="hidden">
              <div>
                <label
                  htmlFor="attention-field-10"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Monto del Abono (S/) *
                </label>
                <input
                  id="attention-field-10"
                  type="number"
                  min={1}
                  max={Math.max(
                    0,
                    (paymentVisit.price_charged || 0) - (paymentVisit.amount_paid || 0),
                  )}
                  className="form-input rounded-xl border-black-light dark:border-dark-light text-sm w-full font-bold"
                  value={paymentDraft.amount}
                  onChange={(e) =>
                    setPaymentDraft((current) => ({ ...current, amount: Number(e.target.value) }))
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="attention-field-11"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Método de Pago *
                </label>
                <SystemSelect
                  id="attention-field-11"
                  className="form-select rounded-xl border-black-light dark:border-dark-light text-sm w-full capitalize"
                  value={paymentDraft.method}
                  onChange={(e) =>
                    setPaymentDraft((current) => ({ ...current, method: e.target.value }))
                  }
                >
                  {paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </SystemSelect>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-black-light dark:border-dark-light">
              <button
                type="button"
                className="btn btn-outline-secondary rounded-xl px-4 min-h-[44px]"
                onClick={() => setIsPaymentModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary rounded-xl px-6 min-h-[44px]"
                onClick={handleAddPaymentSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Guardando...' : 'Confirmar Abono'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal - Finalizar y Cobrar Atención */}
      {isCompleteModalOpen && selectedVisit && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
          <div
            ref={completeRef}
            role="dialog"
            aria-modal="true"
            aria-label="Finalizar atención"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b border-black-light dark:border-dark-light pb-3">
              <h3 className="text-lg font-bold text-black dark:text-white flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-500" /> Finalizar atención
              </h3>
              <button
                aria-label="Cerrar finalización"
                onClick={() => setIsCompleteModalOpen(false)}
                className="workspace-dialog-close"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-zinc-500 space-y-1">
              <div>
                Cliente:{' '}
                <strong className="text-black dark:text-white">{selectedVisit.contact_name}</strong>
              </div>
              <div>
                Servicio:{' '}
                <strong className="text-black dark:text-white">{selectedVisit.service_name}</strong>
              </div>
              <div>
                Precio Total:{' '}
                <strong className="text-primary font-bold">S/ {selectedVisit.price_charged}</strong>
              </div>
            </div>

            {completeError && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
              >
                {completeError}
              </p>
            )}
            <div className="space-y-3 pt-2">
              <PaymentCaptureFields
                allowedMethods={paymentMethods}
                allowNoPayment
                draft={completeForm.payment}
                onChange={(payment) => setCompleteForm((current) => ({ ...current, payment }))}
                remaining={Math.max(
                  0,
                  (selectedVisit.price_charged || 0) - (selectedVisit.amount_paid || 0),
                )}
              />
              <div className="hidden">
                <label
                  htmlFor="attention-field-12"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Método de Pago
                </label>
                <SystemSelect
                  id="attention-field-12"
                  className="form-select rounded-xl border-black-light dark:border-dark-light text-sm w-full capitalize"
                  value={completeForm.payment.method}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({
                      ...prev,
                      payment: { ...prev.payment, method: e.target.value },
                    }))
                  }
                >
                  {paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </SystemSelect>
              </div>

              <div className="hidden">
                <label
                  htmlFor="attention-field-13"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Monto Recibido Hoy (S/)
                </label>
                <input
                  id="attention-field-13"
                  type="number"
                  min={0}
                  className="form-input rounded-xl border-black-light dark:border-dark-light text-sm w-full"
                  value={completeForm.payment.amount}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({
                      ...prev,
                      payment: { ...prev.payment, amount: Number(e.target.value) },
                    }))
                  }
                />
              </div>

              <div className="hidden">
                <input
                  type="checkbox"
                  id="isCredit"
                  className="form-checkbox rounded text-primary"
                  checked={completeForm.payment.mode === 'partial'}
                  onChange={(e) =>
                    setCompleteForm((prev) => ({
                      ...prev,
                      payment: { ...prev.payment, mode: e.target.checked ? 'partial' : 'full' },
                    }))
                  }
                />
                <label
                  htmlFor="isCredit"
                  className="text-xs font-bold text-black dark:text-white cursor-pointer"
                >
                  ¿Queda un saldo a crédito?
                </label>
              </div>

              {completeForm.payment.mode !== 'full' && (
                <div>
                  <label
                    htmlFor="attention-field-14"
                    className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                  >
                    Fecha de cobro del saldo *
                  </label>
                  <SystemDateField
                    id="attention-field-14"
                    aria-label="Fecha de cobro del saldo"
                    type="date"
                    className="form-input rounded-xl border-black-light dark:border-dark-light text-sm w-full bg-white dark:bg-dark"
                    value={completeForm.debt_due_date}
                    onChange={(e) =>
                      setCompleteForm((prev) => ({ ...prev, debt_due_date: e.target.value }))
                    }
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="attention-field-15"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Notas Finales
                </label>
                <textarea
                  id="attention-field-15"
                  rows={2}
                  className="form-textarea rounded-xl border-black-light dark:border-dark-light text-sm w-full"
                  value={completeForm.notes}
                  onChange={(e) => setCompleteForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-black-light dark:border-dark-light">
              <button
                type="button"
                className="btn btn-outline-secondary rounded-xl px-4 min-h-[44px]"
                onClick={() => setIsCompleteModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary rounded-xl px-6 min-h-[44px]"
                onClick={handleCompleteSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Guardando...' : 'Finalizar Atención'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal - Editar Atención (Problema 5: Restricción de Estado) */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
          <div
            ref={editRef}
            role="dialog"
            aria-modal="true"
            aria-label="Editar atención"
            className="bg-white dark:bg-dark border border-black-light dark:border-dark-light rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b border-black-light dark:border-dark-light pb-3">
              <h3 className="text-lg font-bold text-black dark:text-white flex items-center gap-2">
                <Edit className="w-5 h-5 text-primary" /> Editar Atención
              </h3>
              <button
                type="button"
                aria-label="Cerrar edición"
                onClick={() => setIsEditModalOpen(false)}
                className="workspace-dialog-close"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="attention-field-16"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Servicio
                </label>
                <CustomSelect
                  inputId="attention-field-16"
                  options={services.map((s) => ({ value: s.id, label: s.name }))}
                  value={
                    selectedEditService
                      ? { value: selectedEditService.id, label: selectedEditService.name }
                      : null
                  }
                  onChange={(sel) =>
                    setEditForm((prev) => ({ ...prev, service_id: sel?.value || '' }))
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="attention-field-17"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Especialista
                </label>
                <CustomSelect
                  inputId="attention-field-17"
                  options={[
                    { value: '', label: 'Sin asignar' },
                    ...staffList.map((st) => ({ value: st.id, label: st.name })),
                  ]}
                  value={
                    editForm.staff_id
                      ? {
                          value: editForm.staff_id,
                          label:
                            staffList.find((s) => s.id === editForm.staff_id)?.name ||
                            'Sin asignar',
                        }
                      : { value: '', label: 'Sin asignar' }
                  }
                  onChange={(sel) =>
                    setEditForm((prev) => ({ ...prev, staff_id: sel?.value || '' }))
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="attention-field-18"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Fecha y Hora
                </label>
                <CustomDatePicker
                  id="attention-field-18"
                  enableTime
                  value={editForm.scheduled_date}
                  onChangeDate={(dateStr) =>
                    setEditForm((prev) => ({ ...prev, scheduled_date: dateStr }))
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="attention-field-19"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Precio Cobrado (S/)
                </label>
                <input
                  id="attention-field-19"
                  type="number"
                  min={0}
                  className="form-input rounded-xl border-black-light dark:border-dark-light text-sm"
                  value={editForm.price_charged}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, price_charged: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="rounded-xl bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
                <strong>{VISIT_LABELS[editForm.status]}</strong>
                <p className="mt-1 text-zinc-500">
                  Cambiar la fecha vuelve a dejar la cita por recibir. Para finalizar o registrar
                  una ausencia, usa las acciones de la atención.
                </p>
              </div>

              <div>
                <label
                  htmlFor="attention-field-20"
                  className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-300 block mb-1"
                >
                  Notas
                </label>
                <textarea
                  id="attention-field-20"
                  rows={2}
                  className="form-textarea rounded-xl border-black-light dark:border-dark-light text-sm w-full"
                  value={editForm.notes}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-black-light dark:border-dark-light">
              <button
                type="button"
                className="btn btn-outline-secondary rounded-xl px-4 min-h-[44px]"
                onClick={() => setIsEditModalOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary rounded-xl px-6 min-h-[44px]"
                onClick={handleEditSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
