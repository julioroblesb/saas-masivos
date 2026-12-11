import { formatBusinessDateKey } from './business-date';

/** Work in progress first, then today's arrivals, then unresolved older reservations. */
export function sortReceptionVisits<T extends { status: string; visit_date: string | null }>(
  visits: readonly T[],
  today: string,
): T[] {
  const rank = (visit: T) =>
    visit.status === 'en_curso' ? 0 : formatBusinessDateKey(visit.visit_date) === today ? 1 : 2;
  return [...visits].sort((a, b) => {
    const group = rank(a) - rank(b);
    if (group) return group;
    const time =
      (a.visit_date ? Date.parse(a.visit_date) || 0 : 0) -
      (b.visit_date ? Date.parse(b.visit_date) || 0 : 0);
    return rank(a) === 2 ? -time : time;
  });
}
