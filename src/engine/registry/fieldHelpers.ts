import type { FieldOption, FormField } from '../schema/types';

export function normalizeOptions(options: FieldOption[] | undefined): { label: string; value: string }[] {
  return (options ?? []).map(o => typeof o === 'string' ? { label: o, value: o } : o);
}

export function isAnswerable(field: FormField): boolean {
  return field.element !== 'section';
}

export function defaultValueFor(field: FormField): unknown {
  if (field.defaultValue !== undefined) return field.defaultValue;
  switch (field.element) {
    case 'checkboxes': return [];
    case 'boolean': return false;
    case 'number': case 'rating': case 'scale': return '';
    case 'file': return [];
    default: return '';
  }
}
