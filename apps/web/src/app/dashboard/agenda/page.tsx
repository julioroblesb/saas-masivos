import { SectionError } from '@/components/ui/section-error';
import { format } from 'date-fns';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { getAgendaData } from './actions';
import { AgendaView } from './AgendaView';
import { formatBusinessDateKey } from '@/lib/business-date';

export const metadata = { title: 'Agenda y citas' };

export const dynamic = 'force-dynamic';

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;

  // Determine the month to display (defaults to current month)
  const monthStr =
    month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
      ? month
      : formatBusinessDateKey(new Date()).slice(0, 7);
  const [year, monthNum] = monthStr.split('-').map(Number);
  const monthDate = new Date(year, monthNum - 1, 1);

  // Calculate the full calendar grid range (Mon–Sun spanning the month)
  const gridStart = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 });

  const { services, visits, contacts, staff, error } = await getAgendaData(
    `${format(gridStart, 'yyyy-MM-dd')}T00:00:00-05:00`,
    `${format(gridEnd, 'yyyy-MM-dd')}T23:59:59.999-05:00`,
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="workspace-page-heading">
        <div>
          <h1 className="type-page-title text-zinc-900 dark:text-white">Agenda y citas</h1>
          <p className="text-sm font-medium text-zinc-500 mt-2">
            Cada cita en su lugar. Organiza el tiempo de tus clientes y de tu equipo.
          </p>
        </div>
      </div>

      {error ? (
        <SectionError />
      ) : (
        <AgendaView
          initialVisits={visits}
          services={services}
          contacts={contacts}
          staffList={staff}
          initialMonth={monthStr}
        />
      )}
    </div>
  );
}
