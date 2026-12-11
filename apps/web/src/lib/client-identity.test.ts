import { describe, expect, it } from 'vitest';
import { clientIdentityOption, matchesClientSearch } from './client-identity';

describe('client identity at reception', () => {
  const a = clientIdentityOption({
    id: 'one',
    name: 'María Torres',
    document_number: '71234567',
    phone: '51987654321',
  });
  const b = clientIdentityOption({ id: 'two', name: 'María Torres', phone: '51911112222' });
  it('distinguishes equal names with DNI, falling back to phone', () => {
    expect(a.label).toBe('María Torres · DNI 71234567');
    expect(b.label).toBe('María Torres · Cel. 51911112222');
    expect(a.value).not.toBe(b.value);
  });
  it('finds the same client by accent-insensitive name, DNI and phone even when phone is not displayed', () => {
    for (const query of ['maria torres', '71234567', '987654321', '+51 987 654 321']) {
      expect(matchesClientSearch(a.searchText, query)).toBe(true);
      expect(query === 'maria torres' || matchesClientSearch(b.searchText, query)).toBe(
        query === 'maria torres',
      );
    }
  });
  it('requires all name tokens instead of matching an unrelated identity', () => {
    expect(matchesClientSearch(a.searchText, 'torres maria')).toBe(true);
    expect(matchesClientSearch(a.searchText, 'maria gomez')).toBe(false);
  });
});
