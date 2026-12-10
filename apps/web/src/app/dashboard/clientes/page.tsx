import { SectionError } from '@/components/ui/section-error';
import { getClientsMetrics } from './actions';
import { ClientsTable } from './ClientsTable';

export const metadata = { title: 'Clientes' };

export const dynamic = 'force-dynamic';

export default async function ClientesPage() {
  const { data: clients, error } = await getClientsMetrics();

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="workspace-page-heading">
        <div>
          <h1 className="type-page-title text-black dark:text-white">Clientes</h1>
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">
            Conoce a tus clientes y encuentra el momento de volver a conectar.
          </p>
        </div>
      </div>

      <div className="workspace-panel overflow-hidden">
        {error ? <SectionError /> : <ClientsTable initialClients={clients || []} />}
      </div>
    </div>
  );
}
