import { normalizeSearch } from './workspace-navigation';
export interface SearchableClient {
  name?: string | null;
  phone: string;
  email?: string | null;
  document_number?: string | null;
  opt_in_source?: string | null;
  customer_segment?: string;
  is_archived: boolean;
  total_spent?: number;
  last_visit_at?: string | null;
}
export type ClientSort = 'name' | 'recent' | 'spent';
export function filterClientList<T extends SearchableClient>(
  clients: T[],
  search: string,
  segment: string,
  sort: ClientSort,
): T[] {
  const query = normalizeSearch(search),
    phoneQuery = query.replace(/[\s()+-]/g, '');
  return clients
    .filter(
      (client) =>
        !client.is_archived &&
        (segment === 'Todos' || (client.customer_segment || 'Ocasional') === segment) &&
        (!query ||
          [client.name, client.email, client.document_number, client.opt_in_source].some((value) =>
            normalizeSearch(value || '').includes(query),
          ) ||
          (phoneQuery.length > 0 && client.phone.replace(/[\s()+-]/g, '').includes(phoneQuery))),
    )
    .sort((a, b) => {
      if (sort === 'spent') return (b.total_spent || 0) - (a.total_spent || 0);
      if (sort === 'recent')
        return (Date.parse(b.last_visit_at || '') || 0) - (Date.parse(a.last_visit_at || '') || 0);
      return (a.name || a.phone).localeCompare(b.name || b.phone, 'es', { sensitivity: 'base' });
    });
}
