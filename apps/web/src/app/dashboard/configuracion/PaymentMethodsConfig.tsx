'use client';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { PAYMENT_METHOD_OPTIONS, paymentMethodOptions } from '@/domain/payments/payment-methods';
import { updatePaymentMethodsAction } from './actions';

export function PaymentMethodsConfig({ initialMethods }: { initialMethods: string[] }) {
  const [methods, setMethods] = useState<string[]>(
    paymentMethodOptions(initialMethods).map((option) => option.value),
  );
  const [isSaving, setIsSaving] = useState(false);
  const handleSave = async () => {
    if (!methods.length) {
      toast.error('Selecciona al menos un método de pago');
      return;
    }
    setIsSaving(true);
    try {
      const result = await updatePaymentMethodsAction(methods);
      if (result.error) toast.error(result.error);
      else toast.success('Métodos de pago actualizados');
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <section className="panel space-y-5" aria-labelledby="payment-method-settings-title">
      <div>
        <h2 id="payment-method-settings-title" className="text-xl font-semibold">
          Métodos de Pago
        </h2>
        <p className="mt-2 text-sm text-zinc-500">
          Elige los métodos disponibles al registrar un pago o finalizar una atención.
        </p>
      </div>
      <div className="flex flex-wrap gap-4">
        {PAYMENT_METHOD_OPTIONS.map((option) => (
          <label key={option.value} className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              className="form-checkbox"
              checked={methods.includes(option.value)}
              disabled={isSaving}
              onChange={() =>
                setMethods((current) =>
                  current.includes(option.value)
                    ? current.filter((value) => value !== option.value)
                    : [...current, option.value],
                )
              }
            />
            {option.label}
          </label>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-primary min-h-11"
        disabled={isSaving || !methods.length}
        onClick={handleSave}
      >
        {isSaving ? 'Guardando...' : 'Guardar métodos de pago'}
      </button>
    </section>
  );
}
