export const PAYMENT_METHOD_OPTIONS = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'yape', label: 'Yape' },
  { value: 'plin', label: 'Plin' },
  { value: 'transferencia', label: 'Transferencia bancaria' },
  { value: 'tarjeta', label: 'Tarjeta / POS' },
] as const;

export function paymentMethodOptions(methods?: string[]) {
  const selected = PAYMENT_METHOD_OPTIONS.filter((option) => methods?.includes(option.value));
  return selected.length ? selected : [...PAYMENT_METHOD_OPTIONS];
}
