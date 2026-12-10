import {
  CalendarDays,
  ClipboardList,
  House,
  Megaphone,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  UserRound,
} from 'lucide-react';

export const workspaceNavigation = [
  {
    href: '/dashboard',
    label: 'Resumen',
    description: 'Indicadores y actividad de tu negocio',
    group: 'Tu negocio',
    icon: House,
  },
  {
    href: '/dashboard/agenda',
    label: 'Agenda',
    description: 'Citas, disponibilidad y reservas',
    group: 'Tu negocio',
    icon: CalendarDays,
  },
  {
    href: '/dashboard/clientes',
    label: 'Clientes',
    description: 'Contactos, historial y fidelización',
    group: 'Tu negocio',
    icon: Users,
  },
  {
    href: '/dashboard/atenciones',
    label: 'Atenciones',
    description: 'Servicios en curso e historial',
    group: 'Tu negocio',
    icon: ClipboardList,
  },
  {
    href: '/dashboard/cobranza',
    label: 'Cobranza',
    description: 'Saldos pendientes y registro de pagos',
    group: 'Tu negocio',
    icon: Wallet,
  },
  {
    href: '/dashboard/servicios',
    label: 'Servicios',
    description: 'Catálogo, precios y cuidados',
    group: 'Organización',
    icon: Sparkles,
  },
  {
    href: '/dashboard/trabajadoras',
    label: 'Equipo',
    description: 'Especialistas y horarios',
    group: 'Organización',
    icon: UserRound,
  },
  {
    href: '/dashboard/campanas',
    label: 'Campañas',
    description: 'Crear y revisar campañas de WhatsApp',
    group: 'Comunicación',
    icon: Megaphone,
  },
  {
    href: '/dashboard/mensajeria',
    label: 'Mensajería',
    description: 'Envíos programados y resultados',
    group: 'Comunicación',
    icon: MessageSquare,
  },
  {
    href: '/dashboard/configuracion',
    label: 'Configuración',
    description: 'Negocio, pagos y mensajes automáticos',
    group: 'Preferencias',
    icon: Settings2,
  },
] as const;

export const adminNavigation = [
  {
    href: '/admin',
    label: 'Administración',
    description: 'Negocios, demostraciones y suscripciones',
    group: 'Plataforma',
    icon: ShieldCheck,
  },
] as const;

export function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
}

export function isCurrentRoute(pathname: string, href: string) {
  return (
    pathname === href ||
    (href !== '/dashboard' && href !== '/admin' && pathname.startsWith(`${href}/`))
  );
}
