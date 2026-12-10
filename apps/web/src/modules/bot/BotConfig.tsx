import Link from 'next/link';
import { ArrowUpRight, HeartHandshake, MessageSquare, Megaphone } from 'lucide-react';

export function BotConfig() {
  return (
    <div className="space-y-6">
      <div className="workspace-page-heading">
        <div>
          <h1>Automatizaciones de WhatsApp</h1>
          <p>Acompaña a tus clientes antes de su próxima visita, sin repetir las mismas tareas.</p>
        </div>
        <Link href="/dashboard/mensajeria" className="btn btn-outline-primary">
          Revisar mensajes <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          {
            title: 'Agradecimiento y cuidados',
            description:
              'Al completar una atención, envía un agradecimiento y las indicaciones de cuidado del servicio.',
            href: '/dashboard/configuracion',
            action: 'Configurar mensajes',
            icon: HeartHandshake,
          },
          {
            title: 'Seguimiento posterior',
            description:
              'Prepara un mensaje para saber cómo se encuentra tu cliente después de su atención.',
            href: '/dashboard/configuracion',
            action: 'Configurar seguimiento',
            icon: MessageSquare,
          },
          {
            title: 'Campañas para reconectar',
            description:
              'Elige tus contactos y prepara una secuencia de mensajes para volver a conectar con ellos.',
            href: '/dashboard/campanas',
            action: 'Crear una campaña',
            icon: Megaphone,
          },
        ].map((item) => (
          <section key={item.title} className="workspace-panel flex flex-col p-6">
            <item.icon size={24} className="mb-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold">{item.title}</h2>
            <p className="mt-3 flex-1 text-sm text-muted">{item.description}</p>
            <Link
              href={item.href}
              className="mt-6 flex min-h-11 items-center justify-between gap-2 text-sm font-semibold text-primary"
            >
              {item.action}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </section>
        ))}
      </div>
      <section className="workspace-panel p-6">
        <h2 className="text-lg font-semibold">Un flujo que puedes seguir</h2>
        <ol className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <li>
            <strong className="block">1. Configura tus mensajes</strong>
            <span className="mt-2 block text-muted">
              Personaliza el contenido y los cuidados de cada servicio.
            </span>
          </li>
          <li>
            <strong className="block">2. Completa la atención</strong>
            <span className="mt-2 block text-muted">
              Los mensajes habilitados se agregan a la programación.
            </span>
          </li>
          <li>
            <strong className="block">3. Revisa el resultado</strong>
            <span className="mt-2 block text-muted">
              Consulta el estado de los envíos en Mensajería.
            </span>
          </li>
        </ol>
      </section>
    </div>
  );
}
