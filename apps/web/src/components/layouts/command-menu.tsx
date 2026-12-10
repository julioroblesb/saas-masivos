'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { adminNavigation, normalizeSearch, workspaceNavigation } from '@/lib/workspace-navigation';

export default function CommandMenu({ isAdmin = false }: { isAdmin?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(0);
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const navigation = isAdmin ? adminNavigation : workspaceNavigation;
  const results = navigation.filter((item) =>
    normalizeSearch(`${item.label} ${item.description}`).includes(normalizeSearch(search)),
  );
  const activeIndex = Math.min(selected, Math.max(0, results.length - 1));
  const changeOpen = (value: boolean) => {
    setOpen(value);
    if (!value) {
      setSearch('');
      setSelected(0);
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
        setSearch('');
        setSelected(0);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = (href: string) => {
    changeOpen(false);
    router.push(href);
  };
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="workspace-search"
        onClick={() => changeOpen(true)}
        aria-label="Buscar una sección"
        aria-keyshortcuts="Control+k Meta+k"
      >
        <Search size={17} aria-hidden="true" />
        <span className="hidden sm:inline">Ir a una sección…</span>
        <kbd className="hidden lg:inline-flex">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent finalFocus={triggerRef} className="!max-w-xl !gap-0 !overflow-hidden !p-0">
          <DialogTitle className="sr-only">Buscar una sección</DialogTitle>
          <DialogDescription className="sr-only">
            Escribe el nombre de una sección. Usa las flechas para elegir y Enter para abrir.
          </DialogDescription>
          <div className="flex items-center gap-3 border-b border-black-light p-5 pr-14 dark:border-dark-light">
            <Search className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <input
              autoFocus
              role="combobox"
              aria-label="Nombre de la sección"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={results.length ? `${listId}-${activeIndex}` : undefined}
              className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
              placeholder="Agenda, clientes, cobranza…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setSelected(0);
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  setSelected((value) =>
                    results.length
                      ? (value + (event.key === 'ArrowDown' ? 1 : -1) + results.length) %
                        results.length
                      : 0,
                  );
                }
                if (event.key === 'Enter' && results[activeIndex]) {
                  event.preventDefault();
                  navigate(results[activeIndex].href);
                }
              }}
            />
          </div>
          <div
            id={listId}
            role="listbox"
            aria-label="Secciones disponibles"
            className="max-h-[55dvh] overflow-y-auto p-2"
          >
            {results.map((item, index) => (
              <button
                key={item.href}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                type="button"
                onMouseMove={() => setSelected(index)}
                onClick={() => navigate(item.href)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left ${index === activeIndex ? 'bg-primary/8 text-primary' : 'hover:bg-zinc-50 dark:hover:bg-zinc-900'}`}
              >
                <item.icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="block text-xs text-muted">{item.description}</span>
                </span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            ))}
            {!results.length && (
              <p role="status" className="px-4 py-10 text-center text-sm text-muted">
                No encontramos esa sección. Prueba con «agenda» o «clientes».
              </p>
            )}
          </div>
          <div className="border-t border-black-light px-5 py-3 text-xs text-muted dark:border-dark-light">
            ↑ ↓ para elegir · Enter para abrir · Esc para cerrar
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
