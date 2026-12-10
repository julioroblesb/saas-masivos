import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="flex min-h-[80dvh] flex-col items-center justify-center px-6 py-16 text-center">
      <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Search size={25} aria-hidden="true" />
      </span>
      <p className="mb-3 text-sm font-semibold text-muted">Página no disponible · 404</p>
      <h1 className="text-2xl font-semibold tracking-tight">No encontramos esta página</h1>
      <p className="mt-3 max-w-md text-base text-muted">
        Puede que el enlace haya cambiado. Vuelve a tu panel para continuar con tu negocio.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/dashboard" className="btn btn-primary min-h-11">
          Ir a mi panel
        </Link>
        <Link href="/" className="btn btn-outline-secondary min-h-11">
          <ArrowLeft size={16} aria-hidden="true" />
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
