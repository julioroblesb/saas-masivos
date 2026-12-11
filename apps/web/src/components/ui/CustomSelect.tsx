'use client';
import React, { useId } from 'react';
import type { Props as SelectProps, StylesConfig } from 'react-select';
import dynamic from 'next/dynamic';
import { matchesClientSearch } from '@/lib/client-identity';

// react-select's Emotion insertion tags are unstable across streamed SSR chunks.
// Render this interactive control in the browser with an identical loading shell.
const Select = dynamic<SelectProps<CustomSelectOption, false>>(
  () => import('react-select').then((module) => module.default),
  {
    ssr: false,
    loading: () => <div className="form-input min-h-11 text-zinc-500">Seleccionar…</div>,
  },
);

export interface CustomSelectOption {
  label: string;
  value: string;
  searchText?: string;
}

const customStyles: StylesConfig<CustomSelectOption, false> = {
  control: (base, state) => ({
    ...base,
    backgroundColor: 'var(--bg-select, #fff)',
    borderColor: state.isFocused ? 'var(--primary-color, #E11D48)' : 'var(--border-color, #E4E4E7)',
    borderRadius: '0.5rem', // rounded-lg
    padding: '0px',
    minHeight: 'var(--control-height, 38px)',
    fontSize: 'var(--control-font-size, 0.875rem)',
    boxShadow: state.isFocused
      ? '0 0 0 1px var(--primary-color, #E11D48)'
      : '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    '&:hover': {
      borderColor: 'var(--primary-color, #E11D48)',
    },
  }),
  input: (base) => ({ ...base, color: 'var(--text-color, #0A0A0A)' }),
  valueContainer: (base) => ({ ...base, padding: '2px 8px' }),
  indicatorsContainer: (base) => ({ ...base, maxHeight: 'var(--control-height, 38px)' }),
  menu: (base) => ({
    ...base,
    backgroundColor: 'var(--bg-select, #fff)',
    borderRadius: '0.5rem', // rounded-lg
    overflow: 'hidden',
    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
    border: '1px solid var(--border-color, #E4E4E7)',
    zIndex: 10001,
  }),
  option: (base, state) => ({
    ...base,
    minHeight: 44,
    display: 'flex',
    alignItems: 'center',
    backgroundColor: state.isSelected
      ? 'var(--primary-color, #E11D48)'
      : state.isFocused
        ? 'var(--hover-bg, #FAFAFA)'
        : 'transparent',
    color: state.isSelected ? '#fff' : 'var(--text-color, #0A0A0A)',
    cursor: 'pointer',
    '&:active': {
      backgroundColor: 'var(--primary-color, #E11D48)',
      color: '#fff',
    },
  }),
  singleValue: (base) => ({
    ...base,
    color: 'var(--text-color, #0A0A0A)',
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 10001,
  }),
  placeholder: (base) => ({
    ...base,
    color: 'var(--muted-color, #71717A)',
  }),
};

export function CustomSelect(props: SelectProps<CustomSelectOption, false>) {
  const instanceId = useId();
  return (
    <div className="custom-select-wrapper w-full">
      <style jsx global>{`
        .custom-select-wrapper {
          --bg-select: #ffffff;
          --border-color: #e4e4e7; /* zinc-200 */
          --text-color: #0a0a0a; /* zinc-950 */
          --muted-color: #71717a; /* zinc-500 */
          --hover-bg: #fafafa; /* zinc-50 */
          --primary-color: #e11d48; /* rose-600 */
        }
        .dark .custom-select-wrapper {
          --bg-select: #0a0a0a; /* zinc-950 */
          --border-color: #27272a; /* zinc-800 */
          --text-color: #fafafa; /* zinc-50 */
          --muted-color: #a1a1aa; /* zinc-400 */
          --hover-bg: #18181b; /* zinc-900 */
          --primary-color: #e11d48; /* rose-600 */
        }
        .dark .renova-select__menu {
          --bg-select: #18191c;
          --text-color: #f4f4f5;
          --border-color: #303136;
          --hover-bg: #27272a;
          --muted-color: #b0b3bd;
        }

        .custom-select-wrapper .css-13cymwt-control {
          border-radius: 0.5rem;
        }
      `}</style>
      <Select
        instanceId={instanceId}
        classNamePrefix="renova-select"
        placeholder="Seleccionar…"
        noOptionsMessage={() => 'No encontramos opciones'}
        loadingMessage={() => 'Cargando opciones…'}
        filterOption={(option, input) =>
          matchesClientSearch(option.data.searchText ?? option.label, input)
        }
        styles={customStyles}
        menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
        menuPosition="fixed"
        {...props}
      />
    </div>
  );
}
