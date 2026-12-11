'use client';
import { VISIT_LABELS } from '../atenciones/ReceptionVisitList';
import { SystemSelect } from '@/components/ui/SystemSelect';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  formatBusinessTime,
  formatBusinessDateKey,
  formatBusinessDateLabel,
} from '@/lib/business-date';
import { normalizeSearch } from '@/lib/workspace-navigation';
import { insertVisitInState } from '../atenciones/visit-state';
import {
  Calendar as CalendarIcon,
  Kanban,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Plus,
  Search,
  List,
  X,
} from 'lucide-react';
import {
  format,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
  isSameMonth,
  isSameDay,
  isToday,
  isWithinInterval,
} from 'date-fns';
import { es } from 'date-fns/locale';
import { DayVisitsModal } from './DayVisitsModal';
import { VisitDetailsModal } from './VisitDetailsModal';
import { NewBookingModal } from './NewBookingModal';
import type {
  AtencionContact,
  AtencionService,
  AtencionStaff,
  AgendaVisit,
} from '../atenciones/types';

interface AgendaViewProps {
  initialVisits: AgendaVisit[];
  services: AtencionService[];
  contacts: AtencionContact[];
  staffList: AtencionStaff[];
  initialMonth: string; // 'YYYY-MM'
}

const WEEKDAYS = [
  { full: 'Lunes', short: 'L' },
  { full: 'Martes', short: 'M' },
  { full: 'Miércoles', short: 'M' },
  { full: 'Jueves', short: 'J' },
  { full: 'Viernes', short: 'V' },
  { full: 'Sábado', short: 'S' },
  { full: 'Domingo', short: 'D' },
];

export function AgendaView({
  initialVisits,
  services,
  contacts,
  staffList,
  initialMonth,
}: AgendaViewProps) {
  const router = useRouter();
  const [isNavigating, startTransition] = useTransition();
  const [visits, setVisits] = useState<AgendaVisit[]>(initialVisits);

  // Sync when server re-fetches (preserves local inserts until server data arrives)
  useEffect(() => {
    // This state intentionally mirrors refreshed server data after URL navigation.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisits(initialVisits);
  }, [initialVisits]);

  // currentDate drives the displayed month; initialised from URL param
  const [currentDate, setCurrentDate] = useState(() => {
    const [y, m] = initialMonth.split('-').map(Number);
    const today = formatBusinessDateKey(new Date()).split('-').map(Number);
    return new Date(
      y,
      m - 1,
      initialMonth === `${today[0]}-${String(today[1]).padStart(2, '0')}` ? today[2] : 1,
    );
  });

  const [view, setView] = useState<'list' | 'calendar' | 'kanban'>('list');

  // When the month changes, fetch only visits for that range (light query)
  useEffect(() => {
    const [year, month] = initialMonth.split('-').map(Number);
    // Keep browser back/forward navigation aligned with the server's displayed month.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentDate((previous) =>
      previous.getFullYear() === year && previous.getMonth() === month - 1
        ? previous
        : new Date(year, month - 1, 1),
    );
  }, [initialMonth]);

  const nextMonth = () => {
    const next = addMonths(currentDate, 1);
    setCurrentDate(next);
    const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
    startTransition(() => router.push(`?month=${key}`));
  };
  const prevMonth = () => {
    const prev = subMonths(currentDate, 1);
    setCurrentDate(prev);
    const key = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    startTransition(() => router.push(`?month=${key}`));
  };
  const goToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    startTransition(() => router.push(`?month=${key}`));
  };

  // Modals state
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [selectedVisit, setSelectedVisit] = useState<AgendaVisit | null>(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  // Kanban specific state
  const [kanbanFilter, setKanbanFilter] = useState<'day' | 'week' | 'month'>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [staffFilter, setStaffFilter] = useState('all');
  const matchesSearch = (visit: AgendaVisit) => {
    if (staffFilter !== 'all' && visit.staff_id !== staffFilter) return false;
    const query = normalizeSearch(searchQuery);
    return (
      !query ||
      normalizeSearch(
        `${visit.crm_marketing_contacts?.name || ''} ${visit.crm_marketing_contacts?.phone || ''} ${visit.crm_marketing_contacts?.document_number || ''} ${visit.spa_services?.name || ''} ${staffList.find((person) => person.id === visit.staff_id)?.name || ''}`,
      ).includes(query)
    );
  };
  const calendarDay = (timestamp: string) => {
    const [year, month, day] = formatBusinessDateKey(timestamp).split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  // Derive data
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const dateFormat = 'MMMM yyyy';
  const days = eachDayOfInterval({ start: startDate, end: endDate });

  // Render Helpers
  const getVisitsForDay = (day: Date) => {
    return visits.filter((visit) => {
      if (!visit.visit_date) return false;
      const visitDate = calendarDay(visit.visit_date);
      return isSameDay(visitDate, day) && matchesSearch(visit);
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'agendado':
        return 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20';
      case 'en_curso':
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20';
      case 'completado':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20';
      case 'cancelado':
        return 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20';
      case 'no_asistio':
        return 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 border-zinc-500/20';
      default:
        return 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 border-zinc-500/20';
    }
  };

  // Filter kanban visits based on current kanbanFilter, currentDate AND search query
  const kanbanVisits = (() => {
    return visits.filter((visit) => {
      if (!visit.visit_date) return false;
      const visitDate = calendarDay(visit.visit_date);

      let dateMatch = false;
      if (kanbanFilter === 'day') {
        dateMatch = isSameDay(visitDate, currentDate);
      } else if (kanbanFilter === 'week') {
        const wStart = startOfWeek(currentDate, { weekStartsOn: 1 });
        const wEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
        dateMatch = isWithinInterval(visitDate, { start: wStart, end: wEnd });
      } else {
        dateMatch = isSameMonth(visitDate, currentDate);
      }

      if (!dateMatch || !matchesSearch(visit)) return false;

      return true;
    });
  })().sort((a, b) => Date.parse(a.visit_date || '') - Date.parse(b.visit_date || ''));

  return (
    <div className="workspace-panel flex flex-col overflow-hidden" aria-busy={isNavigating}>
      {/* Header controls */}
      <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-800 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
        {/* Navigation */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto">
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-white capitalize">
              {format(currentDate, dateFormat, { locale: es })}
            </h2>
            <div className="flex items-center bg-white dark:bg-dark border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-sm p-1">
              <button
                type="button"
                aria-label="Mes anterior"
                disabled={isNavigating}
                onClick={prevMonth}
                className="workspace-icon-button"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={goToToday}
                className="px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors text-zinc-700 dark:text-zinc-300"
              >
                Hoy
              </button>
              <button
                type="button"
                aria-label="Mes siguiente"
                disabled={isNavigating}
                onClick={nextMonth}
                className="workspace-icon-button"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Actions & View Toggle */}
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div
            className="flex items-center bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl w-full sm:w-auto"
            role="group"
            aria-label="Vista de la agenda"
          >
            <button
              type="button"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium ${view === 'list' ? 'bg-white text-primary dark:bg-dark' : 'text-zinc-500'}`}
            >
              <List size={16} aria-hidden="true" />
              Lista
            </button>
            <button
              onClick={() => setView('calendar')}
              aria-label="Vista de calendario"
              aria-pressed={view === 'calendar'}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${view === 'calendar' ? 'bg-white dark:bg-dark text-primary shadow-sm' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
            >
              <CalendarIcon className="w-4 h-4" />
              <span>Mes</span>
            </button>
            <button
              onClick={() => setView('kanban')}
              aria-label="Vista de tablero"
              aria-pressed={view === 'kanban'}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${view === 'kanban' ? 'bg-white dark:bg-dark text-primary shadow-sm' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
            >
              <Kanban className="w-4 h-4" />
              <span className="hidden sm:inline">Tablero</span>
            </button>
          </div>
          <button
            className="btn btn-primary w-full shrink-0 px-4 sm:w-auto"
            onClick={() => setIsBookingModalOpen(true)}
          >
            <Plus className="w-4 h-4" />
            <span>Nueva cita</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-b border-black-light p-4 dark:border-dark-light sm:px-5">
        <div className="relative min-w-48 flex-1">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Buscar citas"
            className="form-input !pl-10"
            placeholder="Buscar cliente, servicio o celular…"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
        <label className="sr-only" htmlFor="agenda-staff">
          Especialista
        </label>
        <SystemSelect
          id="agenda-staff"
          className="form-select !w-auto max-w-full"
          value={staffFilter}
          onChange={(event) => setStaffFilter(event.target.value)}
        >
          <option value="all">Todo el equipo</option>
          {staffList.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </SystemSelect>
        {view !== 'calendar' && (
          <div className="flex gap-1" role="group" aria-label="Período de citas">
            {(
              [
                { value: 'day', label: 'Día' },
                { value: 'week', label: 'Semana' },
                { value: 'month', label: 'Mes' },
              ] as const
            ).map((period) => (
              <button
                type="button"
                key={period.value}
                className="workspace-pill"
                aria-pressed={kanbanFilter === period.value}
                onClick={() => setKanbanFilter(period.value)}
              >
                {period.label}
              </button>
            ))}
          </div>
        )}
        {(searchQuery || staffFilter !== 'all') && (
          <button
            type="button"
            className="workspace-icon-button"
            aria-label="Limpiar filtros de agenda"
            onClick={() => {
              setSearchQuery('');
              setStaffFilter('all');
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {isNavigating && (
        <p className="px-5 py-3 text-sm text-muted" role="status">
          Cargando citas del mes…
        </p>
      )}
      <div className="flex-1 p-3 sm:p-5 overflow-hidden flex flex-col min-h-[360px]">
        {view === 'list' ? (
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p role="status" className="text-sm text-muted">
                {kanbanVisits.length} {kanbanVisits.length === 1 ? 'cita' : 'citas'} en este período
              </p>
              <span className="text-xs text-muted">Hora de Lima</span>
            </div>
            {kanbanVisits.length ? (
              <ul className="divide-y divide-black-light dark:divide-dark-light">
                {kanbanVisits.map((visit) => (
                  <li key={visit.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedVisit(visit)}
                      className="group flex w-full items-center gap-3 rounded-lg py-4 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900 sm:gap-5 sm:px-3"
                    >
                      <span className="w-16 shrink-0 text-center">
                        <span className="block text-sm font-semibold">
                          {formatBusinessTime(visit.visit_date)}
                        </span>
                        <span className="mt-1 block text-xs text-muted">
                          {formatBusinessDateLabel(visit.visit_date).slice(0, 5)}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold group-hover:text-primary">
                          {visit.crm_marketing_contacts?.name || 'Cliente'}
                        </span>
                        <span className="mt-1 block truncate text-sm text-muted">
                          {visit.spa_services?.name || 'Servicio'}
                        </span>
                        <span className="mt-1 block text-xs text-muted">
                          {staffList.find((person) => person.id === visit.staff_id)?.name ||
                            'Sin especialista'}
                        </span>
                      </span>
                      <span className={`workspace-status ${getStatusColor(visit.status)}`}>
                        {(
                          {
                            agendado: 'Por recibir',
                            en_curso: 'En atención',
                            completado: 'Finalizada',
                            cancelado: 'Cancelada',
                            no_asistio: 'No asistió',
                          } as Record<string, string>
                        )[visit.status] || visit.status}
                      </span>
                      <ChevronRight
                        size={17}
                        className="hidden text-muted sm:block"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="workspace-empty">
                <CalendarIcon size={30} className="text-muted" aria-hidden="true" />
                <h3 className="text-base">
                  {searchQuery || staffFilter !== 'all'
                    ? 'No encontramos citas con esos filtros'
                    : 'Tienes espacio para una nueva cita'}
                </h3>
                <p>
                  {searchQuery || staffFilter !== 'all'
                    ? 'Prueba otro cliente o selecciona todo el equipo.'
                    : 'Reserva un horario y organiza la próxima visita de tu cliente.'}
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setIsBookingModalOpen(true)}
                >
                  Agendar una cita
                </button>
              </div>
            )}
          </div>
        ) : view === 'calendar' ? (
          <div className="flex flex-col h-full bg-white dark:bg-dark rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
            {/* Days of week header */}
            <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
              {WEEKDAYS.map((day) => (
                <div
                  key={day.full}
                  className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-zinc-500 sm:px-2 sm:py-3 sm:tracking-wider"
                  aria-label={day.full}
                >
                  <span className="sm:hidden" aria-hidden="true">
                    {day.short}
                  </span>
                  <span className="hidden sm:inline">{day.full}</span>
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 flex-1 auto-rows-fr">
              {days.map((day) => {
                const dayVisits = getVisitsForDay(day);
                return (
                  <div
                    key={day.toString()}
                    role="button"
                    tabIndex={0}
                    aria-label={`${format(day, "EEEE d 'de' MMMM", { locale: es })}, ${dayVisits.length} citas`}
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === 'Enter' || event.key === ' ')
                      ) {
                        event.preventDefault();
                        setSelectedDay(day);
                      }
                    }}
                    onClick={() => setSelectedDay(day)}
                    className={`min-h-[76px] p-1.5 sm:min-h-[120px] sm:p-2 border-r border-b border-zinc-100 dark:border-zinc-800/60 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/20 group cursor-pointer
                      ${!isSameMonth(day, monthStart) ? 'bg-zinc-50/50 dark:bg-zinc-900/20 text-zinc-400' : 'bg-white dark:bg-dark text-zinc-900 dark:text-zinc-100'}
                      ${isToday(day) ? 'bg-primary/5 dark:bg-primary/5' : ''}
                    `}
                  >
                    <div className="flex items-center justify-between gap-1 sm:mb-2">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium ${isToday(day) ? 'bg-primary text-white shadow-sm shadow-primary/30' : 'group-hover:bg-zinc-200 dark:group-hover:bg-zinc-700 transition-colors'}`}
                      >
                        {format(day, 'd')}
                      </span>
                      {dayVisits.length > 0 && (
                        <>
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/10 px-1 text-xs font-bold text-primary sm:hidden">
                            {dayVisits.length}
                          </span>
                          <span className="hidden rounded-full bg-zinc-100 px-1.5 py-0.5 text-xs font-bold text-zinc-400 dark:bg-zinc-800 sm:inline">
                            {dayVisits.length} citas
                          </span>
                        </>
                      )}
                    </div>

                    {/* Visits List for Day */}
                    <div className="relative hidden h-[calc(100%-40px)] space-y-1.5 overflow-y-auto pr-1 custom-scrollbar sm:block">
                      {dayVisits.slice(0, 3).map((visit) => {
                        const contact = visit.crm_marketing_contacts;
                        const staff = staffList.find((s) => s.id === visit.staff_id);

                        return (
                          <div
                            key={visit.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`Ver cita de ${contact?.name || 'cliente'}`}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                event.stopPropagation();
                                setSelectedVisit(visit);
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVisit(visit);
                            }}
                            className={`px-2 py-1.5 rounded border text-xs flex flex-col gap-1 shadow-sm transition-transform hover:scale-[1.02] cursor-pointer ${getStatusColor(visit.status)}`}
                          >
                            <div className="font-semibold truncate leading-tight">
                              {contact?.name || 'Cliente'}
                            </div>

                            <div className="flex items-center justify-between gap-1 mt-0.5 border-t border-current/10 pt-1">
                              <div className="flex items-center gap-1 opacity-90 text-xs truncate">
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate">{staff?.name || 'Sin asignar'}</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-90 text-xs shrink-0 font-medium">
                                <Clock className="w-3 h-3 shrink-0" />
                                {formatBusinessTime(visit.visit_date)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {dayVisits.length > 3 && (
                        <div className="text-xs font-semibold text-zinc-500 text-center pt-1 pb-1 mt-1 border-t border-zinc-100 dark:border-zinc-800">
                          + {dayVisits.length - 3} citas más
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-x-auto pb-4">
            <div className="flex gap-4 h-full min-w-max">
              {['agendado', 'en_curso', 'completado'].map((colStatus) => {
                const colVisits = kanbanVisits.filter((v) => v.status === colStatus);
                const bgHeader =
                  colStatus === 'agendado'
                    ? 'bg-blue-500'
                    : colStatus === 'en_curso'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';

                return (
                  <div
                    key={colStatus}
                    className="w-[300px] flex flex-col bg-zinc-50/50 dark:bg-zinc-900/30 rounded-2xl border border-zinc-200 dark:border-zinc-800 max-h-full"
                  >
                    <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50 dark:bg-zinc-900/50 rounded-t-2xl">
                      <h3 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 capitalize">
                        <div className={`w-2.5 h-2.5 rounded-full ${bgHeader} shadow-sm`}></div>
                        {VISIT_LABELS[colStatus]}
                      </h3>
                      <span className="bg-white dark:bg-zinc-800 text-xs font-bold px-2 py-1 rounded-full text-zinc-700 dark:text-zinc-300 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 shadow-sm">
                        {colVisits.length}
                      </span>
                    </div>

                    <div className="p-4 flex-1 overflow-y-auto space-y-3 custom-scrollbar">
                      {colVisits.map((visit) => {
                        const contact = visit.crm_marketing_contacts;
                        const service = visit.spa_services;
                        const staff = staffList.find((s) => s.id === visit.staff_id);

                        return (
                          <div
                            key={visit.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`Ver cita de ${contact?.name || 'cliente'}`}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                setSelectedVisit(visit);
                              }
                            }}
                            onClick={() => setSelectedVisit(visit)}
                            className="bg-white dark:bg-dark p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm cursor-pointer hover:border-primary/50 hover:shadow-md transition-all group animate-in fade-in slide-in-from-bottom-2 duration-300"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="font-semibold text-sm group-hover:text-primary transition-colors pr-2 truncate">
                                {contact?.name || 'Cliente'}
                              </div>
                              {visit.price_charged ? (
                                <div className="text-xs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/20 shrink-0">
                                  S/ {visit.price_charged}
                                </div>
                              ) : null}
                            </div>

                            <div className="text-xs text-zinc-500 mb-3 bg-zinc-50 dark:bg-zinc-900 p-2 rounded-lg border border-zinc-100 dark:border-zinc-800/60 line-clamp-2">
                              {service?.name || 'Servicio General'}
                            </div>

                            <div className="flex items-center justify-between pt-2">
                              <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-md">
                                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                                {formatBusinessTime(visit.visit_date)}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
                                <User className="w-3.5 h-3.5 text-zinc-400" />
                                <span className="truncate max-w-[80px]">
                                  {staff?.name || 'Sin asignar'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {colVisits.length === 0 && (
                        <div className="text-center py-10 flex flex-col items-center justify-center text-zinc-400">
                          <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-3">
                            <Kanban className="w-5 h-5 opacity-50" />
                          </div>
                          <p className="text-sm font-medium">No hay citas</p>
                          {searchQuery && (
                            <p className="text-xs opacity-70 mt-1">con esta búsqueda</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {view === 'kanban' && (
        <details className="mt-4 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-dark">
          <summary className="cursor-pointer text-sm font-semibold">
            Canceladas y ausencias (
            {
              kanbanVisits.filter((visit) => ['cancelado', 'no_asistio'].includes(visit.status))
                .length
            }
            )
          </summary>
          <div className="mt-3 space-y-2">
            {kanbanVisits
              .filter((visit) => ['cancelado', 'no_asistio'].includes(visit.status))
              .map((visit) => (
                <button
                  key={visit.id}
                  className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 p-3 text-left text-sm dark:bg-zinc-900"
                  onClick={() => setSelectedVisit(visit)}
                >
                  <span>
                    {visit.crm_marketing_contacts?.name || 'Cliente'} · {visit.spa_services?.name}
                  </span>
                  <span>{VISIT_LABELS[visit.status]}</span>
                </button>
              ))}
          </div>
        </details>
      )}

      {selectedDay && (
        <DayVisitsModal
          date={selectedDay}
          visits={getVisitsForDay(selectedDay)}
          onClose={() => setSelectedDay(null)}
          onVisitClick={(visit) => {
            setSelectedDay(null);
            setSelectedVisit(visit);
          }}
        />
      )}

      {selectedVisit && (
        <VisitDetailsModal
          visit={selectedVisit}
          staffList={staffList}
          onUpdated={(updated) => {
            setVisits((previous) => insertVisitInState(previous, updated));
            setSelectedVisit(updated);
          }}
          onClose={() => setSelectedVisit(null)}
        />
      )}

      {isBookingModalOpen && (
        <NewBookingModal
          contacts={contacts}
          services={services}
          staffList={staffList}
          onClose={() => setIsBookingModalOpen(false)}
          onSuccess={(newVisitData) => {
            if (newVisitData) {
              const fullVisit: AgendaVisit = {
                ...newVisitData,
              };
              setVisits((prev) => insertVisitInState(prev, fullVisit));
            }
            setIsBookingModalOpen(false);
            startTransition(() => {
              router.refresh();
            });
          }}
        />
      )}
    </div>
  );
}
