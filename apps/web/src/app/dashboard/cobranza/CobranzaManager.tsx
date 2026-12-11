'use client';

import { useCallback, useRef, useState, useTransition } from 'react';
import { useModalFocus } from '@/hooks/useModalFocus';
import { normalizeSearch } from '@/lib/workspace-navigation';
import { Coins, Phone, Search, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { addPaymentAction } from '../atenciones/actions';
import {
  createPaymentDraft,
  PaymentCaptureFields,
  type PaymentDraft,
  requiresOperationReference,
} from '@/components/payments/PaymentCaptureFields';
import { PaymentHistory, type PaymentHistoryItem } from '@/components/payments/PaymentHistory';
import { formatBusinessDateKey, formatBusinessDateTime, formatDateOnly } from '@/lib/business-date';

interface DebtVisit {
  amount_paid: number;
  contact_name?: string | null;
  contact_phone?: string | null;
  debt_due_date?: string | null;
  id: string;
  payment_status?: string | null;
  payments: PaymentHistoryItem[];
  price_charged?: number | null;
  scheduled_date?: string | null;
  service_name?: string | null;
  visit_date?: string | null;
}

const money = (value: number) => `S/ ${Number(value).toFixed(2)}`;

export default function CobranzaManager({
  debts,
  paymentMethods,
}: {
  debts: DebtVisit[];
  paymentMethods?: string[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [localDebts, setLocalDebts] = useState(debts);
  const [previousDebts, setPreviousDebts] = useState(debts);
  if (previousDebts !== debts) {
    setPreviousDebts(debts);
    setLocalDebts(debts);
  }
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'today'>('all');
  const [search, setSearch] = useState('');
  const [paymentVisit, setPaymentVisit] = useState<DebtVisit | null>(null);
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft>(() => createPaymentDraft(0));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const closePayment = useCallback(() => {
    if (!isSubmitting) setPaymentVisit(null);
  }, [isSubmitting]);
  useModalFocus(Boolean(paymentVisit), dialogRef, closePayment);

  const query = normalizeSearch(search);
  const matchedDebts = query
    ? localDebts.filter(
        (debt) =>
          normalizeSearch(debt.contact_name || '').includes(query) ||
          normalizeSearch(debt.service_name || '').includes(query) ||
          (debt.contact_phone || '').includes(query),
      )
    : localDebts;
  const today = formatBusinessDateKey(new Date());
  const filteredDebts = matchedDebts.filter(
    (debt) =>
      dueFilter === 'all' ||
      (debt.debt_due_date &&
        (dueFilter === 'today'
          ? formatBusinessDateKey(debt.debt_due_date) === today
          : formatBusinessDateKey(debt.debt_due_date) < today)),
  );
  const totalDebt = filteredDebts.reduce(
    (sum, debt) => sum + Math.max(0, (debt.price_charged ?? 0) - debt.amount_paid),
    0,
  );

  const openPayment = (debt: DebtVisit) => {
    const remaining = Math.max(0, (debt.price_charged ?? 0) - debt.amount_paid);
    setPaymentVisit(debt);
    setPaymentDraft(createPaymentDraft(remaining, 'full', new Date(), paymentMethods));
  };

  const handleAddPayment = async () => {
    if (!paymentVisit) return;
    const total = paymentVisit.price_charged ?? 0;
    const remaining = Math.max(0, total - paymentVisit.amount_paid);
    if (paymentDraft.amount <= 0 || paymentDraft.amount > remaining) {
      toast.error(`El pago debe ser mayor que cero y no superar ${money(remaining)}.`);
      return;
    }
    if (paymentDraft.mode === 'partial' && paymentDraft.amount >= remaining) {
      toast.error('Para pagar todo el saldo, selecciona “Pago completo”.');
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
      setIsSubmitting(false);
      return;
    }

    const serverTotalPaid = Number(
      res.data?.total_paid ?? paymentVisit.amount_paid + paymentDraft.amount,
    );
    const newRemaining = Math.max(0, total - serverTotalPaid);
    setLocalDebts((current) =>
      newRemaining <= 0
        ? current.filter((debt) => debt.id !== paymentVisit.id)
        : current.map((debt) =>
            debt.id === paymentVisit.id
              ? {
                  ...debt,
                  amount_paid: serverTotalPaid,
                  payment_status: String(res.data?.payment_status || 'parcial'),
                  payments: res.data?.payment
                    ? [res.data.payment as PaymentHistoryItem, ...debt.payments]
                    : debt.payments,
                }
              : debt,
          ),
    );
    toast.success(newRemaining <= 0 ? 'Saldo pagado por completo' : 'Abono parcial registrado');
    setPaymentVisit(null);
    setIsSubmitting(false);
    startTransition(() => router.refresh());
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-[minmax(280px,360px)_minmax(320px,480px)] md:items-center">
        <section
          aria-label="Resumen de cobranza"
          className="flex items-center justify-between border-y border-black-light py-4 dark:border-dark-light sm:rounded-2xl sm:border sm:px-5"
        >
          <div>
            <p className="text-sm font-medium text-zinc-500">Saldo por cobrar</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-danger">{money(totalDebt)}</p>
            <p className="mt-1 text-xs text-zinc-500">
              {filteredDebts.length}{' '}
              {filteredDebts.length === 1 ? 'atención pendiente' : 'atenciones pendientes'}
            </p>
          </div>
          <Coins aria-hidden="true" className="h-6 w-6 text-danger" />
        </section>

        <label className="relative block w-full">
          <span className="sr-only">Buscar deuda</span>
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
          />
          <input
            type="search"
            placeholder="Buscar cliente, teléfono o servicio"
            className="form-input min-h-11 w-full rounded-xl border-black-light bg-white pl-10 dark:border-dark-light dark:bg-dark"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>

      <div role="group" aria-label="Vencimiento de cobranza" className="flex flex-wrap gap-2">
        {(
          [
            { value: 'all', label: 'Todas las deudas' },
            { value: 'overdue', label: 'Vencidas' },
            { value: 'today', label: 'Cobrar hoy' },
          ] as const
        ).map((filter) => (
          <button
            key={filter.value}
            aria-pressed={dueFilter === filter.value}
            className={`btn min-h-11 ${dueFilter === filter.value ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => setDueFilter(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>
      {filteredDebts.length === 0 ? (
        <div className="workspace-empty">
          <Coins className="size-8 text-muted" aria-hidden="true" />
          <h2 className="text-base">
            {search ? 'No encontramos ese saldo' : 'Tus cobros están al día'}
          </h2>
          <p>
            {search
              ? 'Prueba con otro nombre, celular o servicio.'
              : 'Los saldos pendientes de tus atenciones aparecerán aquí.'}
          </p>
          {search && (
            <button type="button" className="btn btn-outline-primary" onClick={() => setSearch('')}>
              Limpiar búsqueda
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {filteredDebts.map((debt) => {
              const pending = Math.max(0, (debt.price_charged ?? 0) - debt.amount_paid);
              return (
                <article
                  key={debt.id}
                  className="rounded-2xl border border-black-light p-4 dark:border-dark-light"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate font-bold text-black dark:text-white">
                        {debt.contact_name || 'Sin nombre'}
                      </h2>
                      <p className="mt-1 truncate text-sm text-zinc-600 dark:text-zinc-300">
                        {debt.service_name}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
                        <Phone aria-hidden="true" className="h-3 w-3" /> +{debt.contact_phone}
                      </p>
                    </div>
                    <strong className="shrink-0 tabular-nums text-danger">{money(pending)}</strong>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-black-light py-3 text-xs dark:border-dark-light">
                    <div>
                      <dt className="text-zinc-500">Atención</dt>
                      <dd className="mt-1 font-semibold">
                        {formatBusinessDateTime(debt.scheduled_date || debt.visit_date)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Fecha acordada</dt>
                      <dd className="mt-1 font-semibold">
                        {debt.debt_due_date ? formatDateOnly(debt.debt_due_date) : 'Sin fecha'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Total</dt>
                      <dd className="mt-1 font-semibold tabular-nums">
                        {money(debt.price_charged ?? 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Pagado</dt>
                      <dd className="mt-1 font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {money(debt.amount_paid)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-2">
                    <PaymentHistory payments={debt.payments} />
                  </div>
                  <button
                    type="button"
                    onClick={() => openPayment(debt)}
                    className="btn btn-primary mt-3 min-h-11 w-full rounded-xl"
                  >
                    Registrar pago
                  </button>
                </article>
              );
            })}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 lg:block">
            <table className="w-full table-fixed text-left">
              <colgroup>
                <col className="w-[32%]" />
                <col className="w-[36%]" />
                <col className="w-[17%]" />
                <col className="w-[15%]" />
              </colgroup>
              <thead className="border-b border-zinc-300 bg-zinc-50 text-sm font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                <tr>
                  <th className="px-5 py-3.5">Cliente y atención</th>
                  <th className="px-5 py-3.5">Pago registrado</th>
                  <th className="px-5 py-3.5 text-right">Por cobrar</th>
                  <th className="px-5 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody>
                {filteredDebts.map((debt) => {
                  const pending = Math.max(0, (debt.price_charged ?? 0) - debt.amount_paid);
                  return (
                    <tr
                      key={debt.id}
                      className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800"
                    >
                      <td className="px-5 py-5 align-middle">
                        <p className="font-semibold text-black dark:text-white">
                          {debt.contact_name || 'Sin nombre'}
                        </p>
                        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                          {debt.service_name}
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">
                          Atención: {formatBusinessDateTime(debt.scheduled_date || debt.visit_date)}
                        </p>
                      </td>
                      <td className="px-5 py-5 align-middle">
                        <div className="max-w-sm">
                          <PaymentHistory payments={debt.payments} variant="compact" />
                        </div>
                      </td>
                      <td className="px-5 py-5 text-right align-middle">
                        <p className="font-bold tabular-nums text-danger">{money(pending)}</p>
                        <p className="mt-1 text-xs text-zinc-500">
                          Total: {money(debt.price_charged ?? 0)}
                        </p>
                      </td>
                      <td className="px-5 py-5 text-right align-middle">
                        <button
                          type="button"
                          onClick={() => openPayment(debt)}
                          className="btn btn-primary min-h-11 whitespace-nowrap rounded-lg px-3 text-sm active:scale-[0.97]"
                        >
                          Registrar pago
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {paymentVisit && (
        <div
          className="fixed inset-0 z-[999] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          role="presentation"
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-busy={isSubmitting}
            aria-labelledby="payment-title"
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl dark:bg-dark sm:max-w-md sm:rounded-3xl"
          >
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-black-light bg-white px-5 py-4 dark:border-dark-light dark:bg-dark">
              <div>
                <h2 id="payment-title" className="text-xl font-bold">
                  Registrar pago
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Saldo: {money((paymentVisit.price_charged ?? 0) - paymentVisit.amount_paid)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                disabled={isSubmitting}
                onClick={closePayment}
                className="grid min-h-11 min-w-11 place-items-center rounded-full hover:bg-zinc-100 active:scale-95 dark:hover:bg-zinc-800"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </header>
            <div className="space-y-5 p-5">
              <PaymentCaptureFields
                allowedMethods={paymentMethods}
                draft={paymentDraft}
                onChange={setPaymentDraft}
                remaining={(paymentVisit.price_charged ?? 0) - paymentVisit.amount_paid}
              />
              <div className="flex gap-3 border-t border-black-light pt-4 dark:border-dark-light">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={closePayment}
                  className="btn btn-outline-secondary min-h-11 flex-1 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleAddPayment}
                  disabled={isSubmitting}
                  className="btn btn-primary min-h-11 flex-1 rounded-xl"
                >
                  {isSubmitting ? 'Guardando…' : 'Guardar pago'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
