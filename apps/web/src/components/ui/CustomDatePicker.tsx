'use client';
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import flatpickr from 'flatpickr';
import type { Instance } from 'flatpickr/dist/types/instance';
import type { Options } from 'flatpickr/dist/types/options';
import { Spanish } from 'flatpickr/dist/l10n/es.js';
import 'flatpickr/dist/flatpickr.min.css';
import type { DateTimePickerHandle } from 'react-flatpickr';
import { formatBusinessDateKey, formatBusinessTime } from '@/lib/business-date';

interface CustomDatePickerProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
> {
  value: string | Date | Date[];
  onChangeDate: (dateStr: string) => void;
  placeholder?: string;
  className?: string;
  enableTime?: boolean;
  timeOnly?: boolean;
  options?: Options;
}

export const CustomDatePicker = forwardRef<DateTimePickerHandle | undefined, CustomDatePickerProps>(
  (
    {
      value,
      onChangeDate,
      placeholder,
      className,
      enableTime = false,
      timeOnly = false,
      options,
      ...props
    },
    ref,
  ) => {
    const fieldId = props.id,
      ariaLabel = props['aria-label'],
      describedBy = props['aria-describedby'];
    const disabled = Boolean(props.disabled);
    const inputRef = useRef<HTMLInputElement>(null);
    const instanceRef = useRef<Instance | undefined>(undefined);
    const changeRef = useRef(onChangeDate);
    const previousOptions = useRef<Options>({});
    useEffect(() => {
      changeRef.current = onChangeDate;
    }, [onChangeDate]);
    useImperativeHandle(
      ref,
      () => ({
        get flatpickr() {
          return instanceRef.current!;
        },
      }),
      [],
    );
    const pickerValue = useMemo(() => {
      if (timeOnly) return value ? new Date(`2000-01-01T${value}`) : '';
      const instant =
        typeof value === 'string' && value ? new Date(value) : value instanceof Date ? value : null;
      return enableTime && instant && !Number.isNaN(instant.getTime())
        ? new Date(`${formatBusinessDateKey(instant)}T${formatBusinessTime(instant)}:00`)
        : value;
    }, [value, enableTime, timeOnly]);
    useEffect(() => {
      if (!inputRef.current) return;
      const picker = flatpickr(inputRef.current, {
        locale: Spanish,
        dateFormat: timeOnly ? 'H:i' : enableTime ? 'Z' : 'Y-m-d',
        disableMobile: true,
        monthSelectorType: 'static',
        noCalendar: timeOnly,
        altInput: true,
        altFormat: timeOnly ? 'H:i' : enableTime ? 'd M Y, H:i' : 'd M Y',
        enableTime,
        time_24hr: true,
        onChange: ([date], dateStr) => {
          if (!date) {
            changeRef.current('');
            return;
          }
          const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
          const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
          changeRef.current(
            timeOnly
              ? time
              : enableTime
                ? new Date(`${day}T${time}:00-05:00`).toISOString()
                : dateStr,
          );
        },
      });
      instanceRef.current = picker;
      if (picker.altInput) {
        if (fieldId) picker.altInput.id = fieldId;
        if (ariaLabel) picker.altInput.setAttribute('aria-label', ariaLabel);
        if (describedBy) picker.altInput.setAttribute('aria-describedby', describedBy);
      }
      previousOptions.current = {};
      return () => {
        picker.destroy();
        instanceRef.current = undefined;
      };
    }, [enableTime, timeOnly, fieldId, ariaLabel, describedBy]);
    useEffect(() => {
      if (instanceRef.current?.altInput) instanceRef.current.altInput.disabled = disabled;
    }, [disabled, enableTime, timeOnly, fieldId, ariaLabel, describedBy]);
    useEffect(() => {
      const next = options ?? {};
      const changes = Object.fromEntries(
        Object.entries(next).filter(
          ([key, val]) => previousOptions.current[key as keyof Options] !== val,
        ),
      );
      if (Object.keys(changes).length) instanceRef.current?.set(changes);
      previousOptions.current = { ...next };
    }, [options, enableTime]);
    useEffect(() => {
      instanceRef.current?.setDate(pickerValue || [], false);
    }, [pickerValue, enableTime]);
    return (
      <div className="custom-datepicker-wrapper w-full relative">
        <style jsx global>{`
          .flatpickr-calendar {
            background: #ffffff;
            border: 1px solid #e4e4e7;
            box-shadow:
              0 10px 25px -5px rgba(0, 0, 0, 0.1),
              0 8px 10px -6px rgba(0, 0, 0, 0.1);
            border-radius: 0.5rem;
            padding: 0.5rem;
            width: min(326px, calc(100vw - 2rem));
          }

          .dark .flatpickr-calendar {
            background: #0a0a0a;
            border: 1px solid #27272a;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
          }

          .flatpickr-months .flatpickr-month {
            background: transparent;
            color: #0a0a0a;
            fill: #0a0a0a;
          }
          .dark .flatpickr-months .flatpickr-month {
            color: #fafafa;
            fill: #fafafa;
          }

          .flatpickr-current-month .flatpickr-monthDropdown-months {
            background: transparent;
          }
          .flatpickr-current-month .flatpickr-monthDropdown-months:hover {
            background: transparent;
          }

          .flatpickr-current-month input.cur-year {
            color: inherit;
          }

          .flatpickr-innerContainer,
          .flatpickr-rContainer,
          .flatpickr-days,
          .dayContainer {
            width: 100%;
            min-width: 0;
            max-width: 100%;
          }
          .flatpickr-day {
            max-width: none;
            flex-basis: 14.285714%;
          }
          .flatpickr-weekdays,
          .flatpickr-weekdaycontainer {
            background: transparent;
            width: 100%;
          }
          .flatpickr-time input,
          .flatpickr-time .flatpickr-time-separator {
            color: #18181b;
            background: transparent;
            padding: 0;
            border: 0;
            box-shadow: none;
          }
          .dark .flatpickr-time input,
          .dark .flatpickr-time .flatpickr-time-separator {
            color: #fafafa;
          }
          span.flatpickr-weekday {
            background: transparent;
            color: #71717a;
            font-weight: 600;
          }
          .dark span.flatpickr-weekday {
            color: #a1a1aa;
          }

          .flatpickr-day {
            border-radius: 0.375rem;
            color: #0a0a0a;
            border: 1px solid transparent;
          }
          .dark .flatpickr-day {
            color: #fafafa;
          }

          .flatpickr-day:hover,
          .flatpickr-day.prevMonthDay:hover,
          .flatpickr-day.nextMonthDay:hover {
            background: #fafafa;
            border-color: #e4e4e7;
          }
          .dark .flatpickr-day:hover,
          .dark .flatpickr-day.prevMonthDay:hover,
          .dark .flatpickr-day.nextMonthDay:hover {
            background: #18181b;
            border-color: #27272a;
          }

          .flatpickr-day.selected,
          .flatpickr-day.selected:hover {
            background: #e11d48 !important;
            border-color: #e11d48 !important;
            color: #ffffff !important;
            font-weight: 600;
          }

          .flatpickr-day.flatpickr-disabled {
            color: #a1a1aa;
          }
          .dark .flatpickr-day.flatpickr-disabled {
            color: #52525b;
          }

          .flatpickr-time {
            border-top: 1px solid #e4e4e7;
            margin-top: 0.5rem;
          }
          .dark .flatpickr-time {
            border-top: 1px solid #27272a;
          }
        `}</style>
        <input
          ref={inputRef}
          placeholder={placeholder}
          className={
            className ||
            'form-input w-full rounded-xl border-black-light dark:border-dark-light focus:border-primary focus:ring-primary shadow-sm bg-white dark:bg-dark'
          }
          {...props}
          aria-label={undefined}
          aria-describedby={undefined}
          id={fieldId ? `${fieldId}__value` : undefined}
          type="hidden"
        />
      </div>
    );
  },
);

CustomDatePicker.displayName = 'CustomDatePicker';
