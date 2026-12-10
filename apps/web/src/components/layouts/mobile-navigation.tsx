'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { Menu } from 'lucide-react';
import { toggleSidebar } from '@/store/themeConfigSlice';
import { useWorkspace } from '@/hooks/queries/useWorkspace';
import { isCurrentRoute, workspaceNavigation } from '@/lib/workspace-navigation';

export default function MobileNavigation() {
  const pathname = usePathname();
  const dispatch = useDispatch();
  const { data } = useWorkspace();
  if (!data || data.role === 'super_admin') return null;
  return (
    <nav className="workspace-mobile-nav" aria-label="Accesos rápidos">
      <ul className="grid grid-cols-5">
        {workspaceNavigation.slice(0, 4).map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isCurrentRoute(pathname, item.href) ? 'page' : undefined}
              className={isCurrentRoute(pathname, item.href) ? 'is-current' : ''}
            >
              <item.icon size={21} strokeWidth={1.8} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => dispatch(toggleSidebar())}
            aria-controls="workspace-sidebar"
          >
            <Menu size={21} aria-hidden="true" />
            <span>Más</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
