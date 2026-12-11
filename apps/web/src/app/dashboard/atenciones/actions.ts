'use server';

import { randomUUID } from 'node:crypto';
import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { formatBusinessDateKey } from '@/lib/business-date';

const emptyToUndefinedDate = z.preprocess((val) => {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  if (val === null) return undefined;
  return val;
}, z.string().date().optional());

const completeVisitSchema = z
  .object({
    idempotency_key: z.string().uuid().optional(),
    payment_method: z.enum(['efectivo', 'yape', 'plin', 'transferencia', 'tarjeta']).optional(),
    payment_date: z.string().datetime({ offset: true }).optional(),
    operation_reference: z.string().trim().max(120).optional(),
    is_credit: z.boolean(),
    initial_payment: z.number().finite().min(0),
    debt_due_date: emptyToUndefinedDate,
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((payload) => payload.initial_payment === 0 || payload.payment_method !== undefined, {
    message: 'Selecciona un método de pago',
    path: ['payment_method'],
  })
  .refine(
    (payload) =>
      payload.initial_payment === 0 ||
      payload.payment_method === 'efectivo' ||
      Boolean(payload.operation_reference && payload.operation_reference.length >= 3),
    { message: 'Ingresa el número de operación', path: ['operation_reference'] },
  )
  .refine((payload) => !payload.is_credit || payload.debt_due_date !== undefined, {
    message: 'Selecciona la fecha de pago de la deuda',
    path: ['debt_due_date'],
  });

const addPaymentSchema = z
  .object({
    idempotency_key: z.string().uuid().optional(),
    amount: z.number().finite().positive(),
    payment_method: z.enum(['efectivo', 'yape', 'plin', 'transferencia', 'tarjeta']),
    payment_date: z.string().datetime({ offset: true }),
    operation_reference: z.string().trim().max(120).optional(),
    visitId: z.string().uuid(),
  })
  .refine(
    (payload) =>
      payload.payment_method === 'efectivo' ||
      Boolean(payload.operation_reference && payload.operation_reference.length >= 3),
    { message: 'Ingresa el número de operación', path: ['operation_reference'] },
  );

function revalidateAllAffectedPaths() {
  revalidatePath('/dashboard/atenciones');
  revalidatePath('/dashboard/agenda');
  revalidatePath('/dashboard/cobranza');
  revalidatePath('/dashboard/clientes');
  revalidatePath('/dashboard');
}

export async function getAtencionesData(
  startDate?: string,
  endDate?: string,
  historyPage = 1,
  historyPageSize = 10,
  focusedVisitId?: string,
) {
  const supabase = await createClient();

  let paymentMethods = ['efectivo', 'yape', 'plin', 'tarjeta', 'transferencia'];
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let companyId: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('company_id')
      .eq('id', user.id)
      .single();
    if (profile?.company_id) {
      companyId = profile.company_id;
    }
  }

  const visitSelect = `
      id,
      company_id,
      contact_id,
      service_id,
      staff_id,
      visit_date,
      scheduled_date,
      duration_minutes,
      status,
      price_charged,
      payment_status,
      debt_due_date,
      completed_at,
      notes,
      created_at,
      care_sent,
      follow_up_date,
      follow_up_sent,
      crm_marketing_contacts!spa_visits_contact_tenant_fkey (
        id,
        name,
        phone
      ),
      spa_services ( id, name, price )
    `;
  const safeHistoryPage = Math.max(1, Math.floor(historyPage));
  const safeHistoryPageSize = [10, 25, 50].includes(historyPageSize) ? historyPageSize : 10;
  const historyOffset = (safeHistoryPage - 1) * safeHistoryPageSize;

  let operationalVisitsQuery = supabase
    .from('spa_visits')
    .select(visitSelect, { count: 'exact' })
    .in('status', ['agendado', 'en_curso'])
    .order('visit_date', { ascending: false })
    .limit(200);

  let historyVisitsQuery = supabase
    .from('spa_visits')
    .select(visitSelect, { count: 'exact' })
    .in('status', ['completado', 'cancelado', 'no_asistio'])
    .order('visit_date', { ascending: false });

  if (startDate) {
    const startBoundary = startDate.includes('T') ? startDate : `${startDate}T00:00:00-05:00`;
    operationalVisitsQuery = operationalVisitsQuery.gte('visit_date', startBoundary);
    historyVisitsQuery = historyVisitsQuery.gte('visit_date', startBoundary);
  }
  if (endDate) {
    const endBoundary = endDate.includes('T') ? endDate : `${endDate}T23:59:59.999-05:00`;
    operationalVisitsQuery = operationalVisitsQuery.lte('visit_date', endBoundary);
    historyVisitsQuery = historyVisitsQuery.lte('visit_date', endBoundary);
  }
  historyVisitsQuery = historyVisitsQuery.range(
    historyOffset,
    historyOffset + safeHistoryPageSize - 1,
  );

  const companySettingsPromise = companyId
    ? supabase.from('companies').select('settings').eq('id', companyId).single()
    : Promise.resolve({ data: null, error: null });

  // Execute independent queries in PARALLEL batch
  const [
    { data: services, error: sErr },
    { data: operationalVisits, error: operationalVisitsError, count: operationalVisitsCount },
    { data: historyVisits, error: historyVisitsError, count: historyTotal },
    { data: contacts, error: cErr },
    { data: staff, error: staffErr },
    { data: staffServices },
    companyRes,
    focusedResult,
  ] = await Promise.all([
    supabase
      .from('spa_services')
      .select(
        'id, company_id, name, description, price, promo_price, min_price, duration_days, care_instructions, care_image_url, is_active, created_at, updated_at',
      )
      .eq('is_active', true)
      .order('name'),
    operationalVisitsQuery,
    historyVisitsQuery,
    supabase
      .from('crm_marketing_contacts')
      .select('id, name, phone, document_number')
      .eq('is_archived', false)
      .order('name'),
    supabase
      .from('spa_staff')
      .select('id, name, role, is_active')
      .eq('is_active', true)
      .order('name'),
    supabase.from('spa_staff_services').select('staff_id, service_id'),
    companySettingsPromise,
    focusedVisitId && z.string().uuid().safeParse(focusedVisitId).success
      ? supabase.from('spa_visits').select(visitSelect).eq('id', focusedVisitId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const visits = [...(operationalVisits || []), ...(historyVisits || [])];
  if (focusedResult.data && !visits.some((visit) => visit.id === focusedResult.data!.id))
    visits.push(focusedResult.data);

  if (
    companyRes?.data?.settings?.payment_methods &&
    companyRes.data.settings.payment_methods.length > 0
  ) {
    paymentMethods = companyRes.data.settings.payment_methods;
  }

  const visitIds = visits.map((visit) => visit.id);
  const visitContactIds = [
    ...new Set(visits.map((visit) => visit.contact_id).filter((id): id is string => Boolean(id))),
  ];
  const paymentsByVisit: Record<string, import('./types').AtencionPayment[]> = {};
  let pErr: string | undefined = undefined;
  let contactDetails: import('./types').AtencionContact[] = [];

  const [paymentsResult, contactDetailsResult] = await Promise.all([
    visitIds.length > 0
      ? supabase
          .from('spa_payments')
          .select('id, visit_id, amount, payment_method, payment_date, operation_reference')
          .in('visit_id', visitIds)
          .order('payment_date', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    visitContactIds.length > 0
      ? supabase
          .from('crm_marketing_contacts')
          .select(
            'id, name, phone, email, document_number, birthday, allergies_and_conditions, preferences, internal_notes, created_at, opt_in_source, customer_segment, total_visits, total_spent, last_visit_date',
          )
          .in('id', visitContactIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (paymentsResult.error) {
    pErr = paymentsResult.error.message;
  } else {
    for (const p of paymentsResult.data || []) {
      if (p.visit_id) {
        (paymentsByVisit[p.visit_id] ||= []).push({
          id: p.id,
          amount: p.amount,
          payment_method: p.payment_method,
          payment_date: p.payment_date,
          operation_reference: p.operation_reference,
        });
      }
    }
  }
  if (contactDetailsResult.error) {
    pErr ||= contactDetailsResult.error.message;
  } else {
    contactDetails = contactDetailsResult.data || [];
  }

  const staffWithServices =
    staff?.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      isActive: s.is_active,
      services:
        staffServices?.filter((ss) => ss.staff_id === s.id).map((ss) => ss.service_id) || [],
    })) || [];
  const contactsById = new Map(contactDetails.map((contact) => [contact.id, contact]));

  return {
    services: services || [],
    visits: visits.map((v) => {
      const embeddedContact = Array.isArray(v.crm_marketing_contacts)
        ? v.crm_marketing_contacts[0]
        : v.crm_marketing_contacts;
      const contactObj = contactsById.get(v.contact_id) ?? embeddedContact;
      const serviceObj = Array.isArray(v.spa_services) ? v.spa_services[0] : v.spa_services;
      return {
        ...v,
        contact_name: contactObj?.name || '',
        contact_phone: contactObj?.phone || '',
        service_name: serviceObj?.name || '',
        amount_paid: (paymentsByVisit[v.id] || []).reduce(
          (sum, payment) => sum + Number(payment.amount),
          0,
        ),
        payments: paymentsByVisit[v.id] || [],
        crm_marketing_contacts: contactObj ?? null,
        spa_services: serviceObj ?? null,
      };
    }) as import('./types').AtencionVisit[],
    historyTotal: historyTotal || 0,
    visitCounts: {
      total: (operationalVisitsCount || 0) + (historyTotal || 0),
      active: (operationalVisits || []).filter((visit) => visit.status === 'en_curso').length,
      upcoming: (operationalVisits || []).filter(
        (visit) =>
          visit.status === 'agendado' &&
          formatBusinessDateKey(visit.visit_date) > formatBusinessDateKey(new Date()),
      ).length,
    },
    contacts: contacts || [],
    staff: staffWithServices,
    paymentMethods,
    error:
      sErr?.message ||
      operationalVisitsError?.message ||
      historyVisitsError?.message ||
      pErr ||
      cErr?.message ||
      staffErr?.message,
  };
}

export async function createVisitAction(payload: {
  contact_id?: string;
  new_contact?: { name: string; phone: string };
  service_id: string;
  status: 'en_curso' | 'completado' | 'cancelado' | 'agendado' | 'no_asistio';
  price_charged: number;
  scheduled_date: string;
  notes?: string;
  staff_id?: string;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('company_id')
    .eq('id', user.id)
    .single();

  if (!profile?.company_id) return { error: 'Empresa no encontrada' };

  const selectedTime = new Date(payload.scheduled_date).getTime();
  const nowTime = Date.now();
  if (payload.status === 'agendado' && selectedTime < nowTime - 5 * 60 * 1000) {
    return {
      error:
        'La fecha y hora seleccionadas ya pasaron. Por favor, selecciona una fecha futura o registra la atención directamente en el historial.',
    };
  }

  const { data: result, error } = await supabase.rpc('rpc_register_visit', {
    p_contact_id: payload.contact_id || null,
    p_new_contact: payload.new_contact || undefined,
    p_service_id: payload.service_id,
    p_staff_id: payload.staff_id || null,
    p_visit_date: new Date(payload.scheduled_date).toISOString(),
    p_price_charged: payload.price_charged,
    p_notes: payload.notes,
    p_status: payload.status,
  });
  if (error || !result) return { error: error?.message ?? 'No se pudo registrar la atención' };
  const visitId = (result as { visit_id: string }).visit_id;
  const { data, error: readError } = await supabase
    .from('spa_visits')
    .select()
    .eq('id', visitId)
    .single();
  if (readError || !data) return { error: readError?.message ?? 'No se pudo leer la atención' };

  revalidateAllAffectedPaths();
  return { success: true, data };
}

export async function updateVisitStatusAction(
  visitId: string,
  status: 'completado' | 'cancelado' | 'no_asistio',
) {
  const supabase = await createClient();

  if (status === 'completado') {
    const { error } = await supabase.rpc('rpc_complete_visit', {
      p_visit_id: visitId,
    });
    if (error) return { error: error.message };
    revalidateAllAffectedPaths();
    return { success: true };
  }

  const { error } = await supabase.rpc('rpc_set_visit_outcome', {
    p_status: status,
    p_visit_id: visitId,
  });
  if (error) {
    return { error: error.message };
  }

  revalidateAllAffectedPaths();
  return { success: true };
}

export async function addPaymentAction(
  visitId: string,
  payload: {
    idempotency_key?: string;
    amount: number;
    payment_method: 'efectivo' | 'yape' | 'plin' | 'transferencia' | 'tarjeta';
    payment_date: string;
    operation_reference?: string;
  },
) {
  const parsed = addPaymentSchema.safeParse({ ...payload, visitId });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos de abono inválidos' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado' };

  const { data, error } = await supabase.rpc('rpc_add_visit_payment', {
    p_amount: parsed.data.amount,
    p_idempotency_key: parsed.data.idempotency_key ?? randomUUID(),
    p_operation_reference: parsed.data.operation_reference,
    p_payment_date: parsed.data.payment_date,
    p_payment_method: parsed.data.payment_method,
    p_visit_id: parsed.data.visitId,
  });
  if (error) return { error: error.message };

  revalidateAllAffectedPaths();
  return { success: true, data };
}

export async function completeAndPayVisitAction(
  visitId: string,
  payload: {
    idempotency_key?: string;
    payment_method?: string;
    payment_date?: string;
    operation_reference?: string;
    is_credit: boolean;
    initial_payment: number;
    debt_due_date?: string;
    notes?: string;
  },
) {
  const parsed = completeVisitSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Los datos para completar la atención no son válidos',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado' };

  const { data, error } = await supabase.rpc('rpc_complete_visit_with_payment', {
    p_debt_due_date: parsed.data.debt_due_date,
    p_idempotency_key:
      parsed.data.initial_payment > 0 ? (parsed.data.idempotency_key ?? randomUUID()) : undefined,
    p_initial_payment: parsed.data.initial_payment,
    p_is_credit: parsed.data.is_credit,
    p_notes: parsed.data.notes,
    p_operation_reference: parsed.data.operation_reference,
    p_payment_date: parsed.data.payment_date,
    p_payment_method: parsed.data.payment_method,
    p_visit_id: visitId,
  });
  if (error) {
    return { error: 'Error finalizando atención: ' + error.message };
  }

  revalidateAllAffectedPaths();
  return { success: true, data };
}

export async function deleteVisitAction(visitId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado' };

  const { error } = await supabase.rpc('rpc_set_visit_outcome', {
    p_status: 'cancelado',
    p_visit_id: visitId,
  });
  if (error) return { error: error.message };

  revalidateAllAffectedPaths();
  return { success: true };
}

export async function editVisitAction(
  visitId: string,
  payload: {
    service_id: string;
    staff_id?: string;
    scheduled_date: string;
    price_charged: number;
    status: string;
    notes?: string;
    duration_minutes?: number;
  },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado' };

  const { error } = await supabase.rpc('rpc_update_visit', {
    p_visit_id: visitId,
    p_service_id: payload.service_id,
    p_staff_id: payload.staff_id ?? null,
    p_visit_date: new Date(payload.scheduled_date).toISOString(),
    p_price_charged: payload.price_charged,
    p_notes: payload.notes,
    p_duration_minutes: payload.duration_minutes ?? undefined,
    p_status: payload.status,
  });

  if (error) return { error: error.message };

  revalidateAllAffectedPaths();
  return { success: true };
}

export async function rescheduleVisitAction(visitId: string, newDate: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'No autorizado' };

    const { error } = await supabase.rpc('rpc_reschedule_visit', {
      p_visit_id: visitId,
      p_new_date: new Date(newDate).toISOString(),
    });

    if (error) return { error: error.message };

    revalidateAllAffectedPaths();
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : 'Error interno' };
  }
}

export async function checkInVisitAction(visitId: string) {
  if (!z.string().uuid().safeParse(visitId).success) return { error: 'Cita inválida' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('rpc_check_in_visit', { p_visit_id: visitId });
  if (error) return { error: error.message };
  revalidateAllAffectedPaths();
  return { success: true };
}

export async function createHistoricalVisitAction(
  payload: Parameters<typeof createVisitAction>[0],
  payment: Parameters<typeof completeAndPayVisitAction>[1],
) {
  const parsed = completeVisitSchema.safeParse(payment);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || 'Revisa el pago' };
  const supabase = await createClient();
  const { data: result, error } = await supabase.rpc('rpc_register_visit_with_payment', {
    p_visit: {
      contact_id: payload.contact_id,
      new_contact: payload.new_contact,
      service_id: payload.service_id,
      staff_id: payload.staff_id,
      scheduled_date: payload.scheduled_date,
      price_charged: payload.price_charged,
      notes: payload.notes,
    },
    p_payment: { ...parsed.data, idempotency_key: parsed.data.idempotency_key ?? randomUUID() },
  });
  if (error || !result) return { error: error?.message || 'No se pudo registrar la atención' };
  const completed = result as { visit_id: string; total_paid: number };
  const { data, error: readError } = await supabase
    .from('spa_visits')
    .select()
    .eq('id', completed.visit_id)
    .single();
  if (readError || !data) return { error: readError?.message || 'No se pudo leer la atención' };
  revalidateAllAffectedPaths();
  return { success: true, data, result: completed };
}
