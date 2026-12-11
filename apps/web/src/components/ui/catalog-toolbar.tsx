'use client';

import { Search, X } from 'lucide-react';
export function CatalogToolbar({
  label,
  value,
  onChange,
  count,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  count: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="workspace-panel flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="relative w-full max-w-md">
        <Search
          size={17}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={label + '…'}
          className="form-input !pl-10 !pr-10"
        />
        {value && (
          <button
            type="button"
            className="absolute right-0 top-1/2 -translate-y-1/2 flex size-8 lg:size-8 max-lg:size-11 items-center justify-center text-muted"
            onClick={() => onChange('')}
            aria-label="Limpiar búsqueda"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <p role="status" className="text-sm text-muted">
          {count} {count === 1 ? 'resultado' : 'resultados'}
        </p>
        {children}
      </div>
    </div>
  );
}
