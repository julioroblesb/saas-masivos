import { normalizeSearch } from './workspace-navigation';

export interface ClientIdentity {
  id?: string;
  name?: string | null;
  phone?: string | null;
  document_number?: string | null;
}
export function clientIdentityLabel(client: ClientIdentity): string {
  return `${client.name || 'Sin nombre'} · ${client.document_number ? `DNI ${client.document_number}` : client.phone ? `Cel. ${client.phone}` : 'Sin documento ni celular'}`;
}
export function clientIdentityOption(client: ClientIdentity) {
  return {
    value: client.id || '',
    label: clientIdentityLabel(client),
    searchText: `${client.name || ''} ${client.document_number || ''} ${client.phone || ''}`,
  };
}
export function matchesClientSearch(text: string, query: string): boolean {
  const normalized = normalizeSearch(query);
  if (/^[\d\s+()-]+$/.test(query)) {
    const digits = query.replace(/\D/g, '');
    return (text.match(/\d{3,}/g) || []).some((identifier) => identifier.includes(digits));
  }
  return normalized.split(/\s+/).every((part) => normalizeSearch(text).includes(part));
}
