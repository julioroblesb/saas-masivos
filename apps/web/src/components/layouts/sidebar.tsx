'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, ChevronRight, X } from 'lucide-react';
import { resetToggleSidebar } from '@/store/themeConfigSlice';
import { IRootState } from '@/store';
import { useWorkspace } from '@/hooks/queries/useWorkspace';
import { useModalFocus } from '@/hooks/useModalFocus';
import { adminNavigation, isCurrentRoute, workspaceNavigation } from '@/lib/workspace-navigation';
import { BrandMark } from '@/components/brand/BrandMark';

function subscribeViewport(callback: () => void) {
  const media = window.matchMedia('(max-width: 1023px)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

export default function Sidebar() {
  const dispatch = useDispatch();
  const pathname = usePathname();
  const open = useSelector((state: IRootState) => state.themeConfig.sidebar);
  const mobile = useSyncExternalStore(
    subscribeViewport,
    () => window.matchMedia('(max-width: 1023px)').matches,
    () => false,
  );
  const { data: workspace, isPending, isError, refetch } = useWorkspace();
  const panel = useRef<HTMLElement>(null);
  const close = useCallback(() => {
    dispatch(resetToggleSidebar());
  }, [dispatch]);
  useModalFocus(mobile && open, panel, close);
  const navigation = workspace?.role === 'super_admin' ? adminNavigation : workspaceNavigation;
  const groups = [...new Set(navigation.map((item) => item.group))];
  useEffect(() => {
    close();
  }, [pathname, close]);
  return (
    <aside
      ref={panel}
      id="workspace-sidebar"
      className={`workspace-sidebar ${open ? 'is-open' : ''}`}
      role={mobile && open ? 'dialog' : undefined}
      aria-modal={mobile && open ? true : undefined}
      aria-label="Menú de navegación"
      inert={mobile && !open}
      tabIndex={-1}
    >
      <Link
        href={workspace?.role === 'super_admin' ? '/admin' : '/dashboard'}
        className="workspace-brand"
      >
        <BrandMark size={34} priority />
        <span>
          <span className="block text-lg font-bold tracking-tight">
            renova<span className="text-primary">.</span>
          </span>
          <span className="block text-xs font-medium text-muted">Tu negocio, en equilibrio</span>
        </span>
      </Link>
      <button
        type="button"
        className="workspace-icon-button absolute right-3 top-5 lg:hidden"
        onClick={close}
        aria-label="Cerrar menú de navegación"
      >
        <X size={20} aria-hidden="true" />
      </button>
      <div className="mx-4 mb-3 rounded-xl border border-black-light bg-zinc-50 px-3 py-3 dark:border-dark-light dark:bg-zinc-900">
        <p className="truncate text-sm font-semibold" title={workspace?.companyName}>
          {workspace?.companyName ?? 'Tu espacio de trabajo'}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {workspace?.role === 'super_admin'
            ? 'Administración de la plataforma'
            : 'Espacio de gestión'}
        </p>
      </div>
      <nav
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4"
        aria-label="Navegación principal"
      >
        {isPending ? (
          <div className="space-y-3 p-3" role="status">
            <span className="sr-only">Cargando navegación</span>
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                className="h-8 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-3 text-sm">
            <p>No pudimos cargar tu espacio.</p>
            <button className="mt-2 text-primary underline" type="button" onClick={() => refetch()}>
              Reintentar
            </button>
          </div>
        ) : (
          groups.map((group) => (
            <div key={group} className="mt-4">
              <p className="mb-2 px-3 text-xs font-semibold text-muted">{group}</p>
              <ul className="space-y-1">
                {navigation
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const active = isCurrentRoute(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`workspace-nav-link ${active ? 'is-current' : ''}`}
                          aria-current={active ? 'page' : undefined}
                          onClick={close}
                        >
                          <item.icon size={19} strokeWidth={1.7} aria-hidden="true" />
                          <span className="flex-1">{item.label}</span>
                          {active && <ChevronRight size={15} aria-hidden="true" />}
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))
        )}
      </nav>
      <div className="mx-4 mb-4 border-t border-black-light pt-4 dark:border-dark-light">
        <Link
          href="/terminos"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center justify-between rounded-lg px-2 text-xs text-muted hover:text-primary"
        >
          Términos y privacidad
          <ArrowUpRight size={15} aria-hidden="true" />
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </Link>
      </div>
    </aside>
  );
}
