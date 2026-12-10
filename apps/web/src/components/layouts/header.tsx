'use client';

import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, LogOut, Menu, Moon, Sun, UserRound } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { IRootState } from '@/store';
import { toggleTheme, toggleSidebar } from '@/store/themeConfigSlice';
import { createClient } from '@/utils/supabase/client';
import { useWorkspace } from '@/hooks/queries/useWorkspace';
import { workspaceNavigation } from '@/lib/workspace-navigation';
import { BrandMark } from '@/components/brand/BrandMark';
import Dropdown from '@/components/dropdown';
import CommandMenu from './command-menu';

const roleNames: Record<string, string> = {
  super_admin: 'Administración',
  owner: 'Propietario',
  employee: 'Equipo',
  tenant: 'Propietario',
};

export default function Header() {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const theme = useSelector((state: IRootState) => state.themeConfig);
  const { data: workspace } = useWorkspace();
  const [leaving, setLeaving] = useState(false);
  const section =
    workspaceNavigation.find((item) => item.href === pathname)?.label ?? 'Administración';
  const logout = async () => {
    setLeaving(true);
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      queryClient.clear();
      router.replace('/login');
      router.refresh();
    } catch {
      toast.error('No pudimos cerrar la sesión. Inténtalo de nuevo.');
      setLeaving(false);
    }
  };
  return (
    <header className="workspace-header">
      <button
        type="button"
        className="workspace-icon-button lg:hidden"
        aria-label="Abrir menú de navegación"
        aria-expanded={theme.sidebar}
        aria-controls="workspace-sidebar"
        onClick={() => dispatch(toggleSidebar())}
      >
        <Menu size={21} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="hidden items-center gap-2 text-sm lg:flex">
          <span className="max-w-64 truncate text-muted" title={workspace?.companyName}>
            {workspace?.companyName ?? 'Tu espacio de trabajo'}
          </span>
          <ChevronRight size={14} className="text-zinc-400" aria-hidden="true" />
          <span className="font-semibold">{section}</span>
        </div>
        <Link
          href={workspace?.role === 'super_admin' ? '/admin' : '/dashboard'}
          className="flex min-w-0 items-center gap-2 lg:hidden"
        >
          <BrandMark size={28} priority />
          <span className="truncate text-sm font-semibold">
            {workspace?.companyName ?? 'Renova CRM'}
          </span>
        </Link>
      </div>
      <CommandMenu isAdmin={workspace?.role === 'super_admin'} />
      <button
        type="button"
        className="workspace-icon-button"
        aria-label={theme.isDarkMode ? 'Activar tema claro' : 'Activar tema oscuro'}
        onClick={() => dispatch(toggleTheme(theme.isDarkMode ? 'light' : 'dark'))}
      >
        {theme.isDarkMode ? (
          <Sun size={19} aria-hidden="true" />
        ) : (
          <Moon size={19} aria-hidden="true" />
        )}
      </button>
      <Dropdown
        btnClassName="workspace-account"
        button={
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {workspace?.email.charAt(0).toUpperCase() || (
                <UserRound size={17} aria-hidden="true" />
              )}
            </span>
            <span className="hidden text-left text-sm sm:block">
              <span className="block font-semibold">Mi cuenta</span>
              <span className="block text-xs text-muted">
                {roleNames[workspace?.role ?? ''] ?? 'Renova'}
              </span>
            </span>
            <ChevronDown className="hidden size-4 text-muted sm:block" aria-hidden="true" />
            <span className="sr-only">Opciones de mi cuenta</span>
          </>
        }
      >
        <div className="w-64 rounded-xl border border-black-light bg-white p-2 shadow-lg dark:border-dark-light dark:bg-dark">
          <div className="border-b border-black-light px-3 py-3 dark:border-dark-light">
            <p className="text-sm font-semibold">
              {roleNames[workspace?.role ?? ''] ?? 'Mi cuenta'}
            </p>
            <p className="mt-1 truncate text-xs text-muted" title={workspace?.email}>
              {workspace?.email}
            </p>
          </div>
          <button
            type="button"
            role="menuitem"
            disabled={leaving}
            className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-danger hover:bg-danger/5 disabled:opacity-50"
            onClick={logout}
          >
            <LogOut size={17} aria-hidden="true" />
            {leaving ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </button>
        </div>
      </Dropdown>
    </header>
  );
}
