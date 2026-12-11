'use client';

import type { InputHTMLAttributes } from 'react';
import { CustomDatePicker } from './CustomDatePicker';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  type: 'date' | 'datetime-local' | 'time';
  value?: string | number | readonly string[];
  onChange?: (event: { target: { value: string } }) => void;
};

/** Uses the same calendar and clock on Windows, desktop and mobile. */
export function SystemDateField({ type, value, onChange, min, max, ...props }: Props) {
  return (
    <CustomDatePicker
      {...props}
      value={String(value ?? '')}
      enableTime={type !== 'date'}
      timeOnly={type === 'time'}
      options={{
        minDate: type === 'date' ? min : undefined,
        maxDate: type === 'date' ? max : undefined,
      }}
      onChangeDate={(next) => onChange?.({ target: { value: next } })}
    />
  );
}
