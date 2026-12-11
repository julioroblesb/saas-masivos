import { describe, expect, it } from 'vitest';
import { sortReceptionVisits } from './reception-order';

describe('reception priorities', () => {
  it('keeps ongoing work visible before today and unresolved older appointments without mutating input', () => {
    const visits = [
      { id: 'old', status: 'agendado', visit_date: '2026-12-09T15:00:00Z' },
      { id: 'today-late', status: 'agendado', visit_date: '2026-12-11T17:00:00Z' },
      { id: 'ongoing', status: 'en_curso', visit_date: '2026-12-10T15:00:00Z' },
      { id: 'today-early', status: 'agendado', visit_date: '2026-12-11T14:00:00Z' },
      { id: 'yesterday', status: 'agendado', visit_date: '2026-12-10T15:00:00Z' },
    ];
    const original = [...visits];
    expect(sortReceptionVisits(visits, '2026-12-11').map((v) => v.id)).toEqual([
      'ongoing',
      'today-early',
      'today-late',
      'yesterday',
      'old',
    ]);
    expect(visits).toEqual(original);
  });
  it('groups dates in Lima across midnight UTC', () => {
    const visits = [
      { id: 'previous-day', status: 'agendado', visit_date: '2026-12-11T03:00:00Z' },
      { id: 'today', status: 'agendado', visit_date: '2026-12-11T05:00:00Z' },
    ];
    expect(sortReceptionVisits(visits, '2026-12-11')[0].id).toBe('today');
  });
});
