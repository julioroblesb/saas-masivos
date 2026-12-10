'use client';
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import flatpickr from 'flatpickr';
import type { Instance } from 'flatpickr/dist/types/instance';
import type { Options } from 'flatpickr/dist/types/options';
import { Spanish } from 'flatpickr/dist/l10n/es.js';
import 'flatpickr/dist/themes/dark.css';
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
  options?: Options;
}

export const CustomDatePicker = forwardRef<DateTimePickerHandle | undefined, CustomDatePickerProps>(
  ({ value, onChangeDate, placeholder, className, enableTime = false, options, ...props }, ref) => {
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
      const instant =
        typeof value === 'string' && value ? new Date(value) : value instanceof Date ? value : null;
      return enableTime && instant && !Number.isNaN(instant.getTime())
        ? new Date(`${formatBusinessDateKey(instant)}T${formatBusinessTime(instant)}:00`)
        : value;
    }, [value, enableTime]);
    useEffect(() => {
      if (!inputRef.current) return;
      const picker = flatpickr(inputRef.current, {
        locale: Spanish,
        dateFormat: enableTime ? 'Z' : 'Y-m-d',
        altInput: true,
        altFormat: enableTime ? 'd M Y, H:i' : 'd M Y',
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
            enableTime ? new Date(`${day}T${time}:00-05:00`).toISOString() : dateStr,
          );
        },
      });
      instanceRef.current = picker;
      if (picker.altInput) {
        for (const attribute of ['aria-label', 'aria-describedby']) {
          const content = inputRef.current.getAttribute(attribute);
          if (content) picker.altInput.setAttribute(attribute, content);
        }
      }
      previousOptions.current = {};
      return () => {
        picker.destroy();
        instanceRef.current = undefined;
      };
    }, [enableTime]);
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
          .custom-datepicker-wrapper .flatpickr-calendar {
            background: #ffffff;
            border: 1px solid #e4e4e7;
            box-shadow:
              0 10px 25px -5px rgba(0, 0, 0, 0.1),
              0 8px 10px -6px rgba(0, 0, 0, 0.1);
            border-radius: 0.5rem;
            padding: 0.5rem;
          }

          .dark .custom-datepicker-wrapper .flatpickr-calendar {
            background: #0a0a0a;
            border: 1px solid #27272a;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
          }

          .custom-datepicker-wrapper .flatpickr-months .flatpickr-month {
            background: transparent;
            color: #0a0a0a;
            fill: #0a0a0a;
          }
          .dark .custom-datepicker-wrapper .flatpickr-months .flatpickr-month {
            color: #fafafa;
            fill: #fafafa;
          }

          .custom-datepicker-wrapper .flatpickr-current-month .flatpickr-monthDropdown-months {
            background: transparent;
          }
          .custom-datepicker-wrapper
            .flatpickr-current-month
            .flatpickr-monthDropdown-months:hover {
            background: transparent;
          }

          .custom-datepicker-wrapper .flatpickr-current-month input.cur-year {
            color: inherit;
          }

          .custom-datepicker-wrapper span.flatpickr-weekday {
            background: transparent;
            color: #71717a;
            font-weight: 600;
          }
          .dark .custom-datepicker-wrapper span.flatpickr-weekday {
            color: #a1a1aa;
          }

          .custom-datepicker-wrapper .flatpickr-day {
            border-radius: 0.375rem;
            color: #0a0a0a;
            border: 1px solid transparent;
          }
          .dark .custom-datepicker-wrapper .flatpickr-day {
            color: #fafafa;
          }

          .custom-datepicker-wrapper .flatpickr-day:hover,
          .custom-datepicker-wrapper .flatpickr-day.prevMonthDay:hover,
          .custom-datepicker-wrapper .flatpickr-day.nextMonthDay:hover {
            background: #fafafa;
            border-color: #e4e4e7;
          }
          .dark .custom-datepicker-wrapper .flatpickr-day:hover,
          .dark .custom-datepicker-wrapper .flatpickr-day.prevMonthDay:hover,
          .dark .custom-datepicker-wrapper .flatpickr-day.nextMonthDay:hover {
            background: #18181b;
            border-color: #27272a;
          }

          .custom-datepicker-wrapper .flatpickr-day.selected,
          .custom-datepicker-wrapper .flatpickr-day.selected:hover {
            background: #e11d48 !important;
            border-color: #e11d48 !important;
            color: #ffffff !important;
            font-weight: 600;
          }

          .custom-datepicker-wrapper .flatpickr-day.flatpickr-disabled {
            color: #a1a1aa;
          }
          .dark .custom-datepicker-wrapper .flatpickr-day.flatpickr-disabled {
            color: #52525b;
          }

          .custom-datepicker-wrapper .flatpickr-time {
            border-top: 1px solid #e4e4e7;
            margin-top: 0.5rem;
          }
          .dark .custom-datepicker-wrapper .flatpickr-time {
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
          type="hidden"
        />
      </div>
    );
  },
);

CustomDatePicker.displayName = 'CustomDatePicker';
