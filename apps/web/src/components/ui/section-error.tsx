'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function SectionError({ onRetry }: { onRetry?: () => unknown }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <section
      role="alert"
      className="workspace-panel flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <AlertCircle size={28} className="text-muted" aria-hidden="true" />
      <h2 className="text-lg font-semibold">No pudimos cargar la información</h2>
      <p className="max-w-sm text-sm text-muted">
        Comprueba tu conexión e inténtalo de nuevo. Los datos que ya guardaste siguen disponibles.
      </p>
      <button
        type="button"
        disabled={pending}
        className="btn btn-outline-primary mt-2"
        onClick={() =>
          startTransition(async () => {
            if (onRetry) await onRetry();
            else router.refresh();
          })
        }
      >
        <RefreshCw size={16} className={pending ? 'animate-spin' : ''} aria-hidden="true" />
        {pending ? 'Volviendo a cargar…' : 'Reintentar'}
      </button>
    </section>
  );
}
