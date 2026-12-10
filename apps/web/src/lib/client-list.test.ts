import { describe, expect, it } from 'vitest';
import { filterClientList } from './client-list';

const clients = [
  {
    name: 'Lucía Núñez',
    phone: '51987654321',
    document_number: '12345678',
    customer_segment: 'VIP',
    is_archived: false,
    total_spent: 450,
    last_visit_at: '2026-12-01',
  },
  {
    name: 'Andrea Díaz',
    phone: '51911111111',
    customer_segment: 'Nuevo',
    is_archived: false,
    total_spent: 80,
    last_visit_at: '2026-12-09',
  },
  {
    name: 'Archivada',
    phone: '51922222222',
    customer_segment: 'VIP',
    is_archived: true,
    total_spent: 800,
  },
];
describe('client list behavior', () => {
  it('finds accented names without accents and documents', () => {
    expect(filterClientList(clients, 'lucia nunez', 'Todos', 'name')).toEqual([clients[0]]);
    expect(filterClientList(clients, '12345678', 'Todos', 'name')).toEqual([clients[0]]);
  });
  it('accepts phone formatting while excluding archived clients', () => {
    expect(filterClientList(clients, '+51 987 654 321', 'Todos', 'name')).toEqual([clients[0]]);
    expect(filterClientList(clients, 'archivada', 'Todos', 'name')).toEqual([]);
  });
  it('combines segment and query and keeps the source order unchanged', () => {
    expect(filterClientList(clients, 'andrea', 'VIP', 'name')).toEqual([]);
    expect(filterClientList(clients, '', 'VIP', 'name')).toEqual([clients[0]]);
    expect(filterClientList(clients, '', 'Todos', 'recent')[0]).toBe(clients[1]);
    expect(filterClientList(clients, '', 'Todos', 'spent')[0]).toBe(clients[0]);
    expect(clients[0].name).toBe('Lucía Núñez');
  });
});
