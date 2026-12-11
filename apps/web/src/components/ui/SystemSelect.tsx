'use client';

import { Children, isValidElement, type ReactNode, type SelectHTMLAttributes } from 'react';
import { CustomSelect } from './CustomSelect';

type Props = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'onChange' | 'value' | 'defaultValue'
> & {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: { target: { value: string } }) => void;
};

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) =>
      isValidElement<{ children?: ReactNode }>(child)
        ? textOf(child.props.children)
        : String(child),
    )
    .join('');
}

/** Consistent keyboard-accessible app menu; never opens the operating-system select. */
export function SystemSelect({
  children,
  value,
  defaultValue,
  onChange,
  id,
  name,
  disabled,
  required,
  className,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}: Props) {
  const options = Children.toArray(children)
    .filter(isValidElement)
    .map((child) => {
      const option = child as React.ReactElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
      }>;
      return {
        value: String(option.props.value ?? textOf(option.props.children)),
        label: textOf(option.props.children),
        isDisabled: option.props.disabled,
      };
    });
  const selected = String(value ?? defaultValue ?? options[0]?.value ?? '');
  return (
    <div className={className?.includes('w-') ? 'min-w-0' : 'w-full min-w-0'}>
      <CustomSelect
        inputId={id}
        name={name}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        required={required}
        isDisabled={disabled}
        isSearchable
        options={options}
        value={options.find((option) => option.value === selected) ?? null}
        onChange={(option) => onChange?.({ target: { value: option?.value ?? '' } })}
      />
    </div>
  );
}
