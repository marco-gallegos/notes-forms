import type { FieldOption, FormDefinition, FormField } from './types';

const ELEMENTS = new Set([
  'section', 'short_text', 'long_text', 'email', 'phone', 'url', 'number',
  'date', 'time', 'dropdown', 'radio', 'checkboxes', 'boolean', 'rating', 'scale', 'file',
]);

export interface ValidationIssue {
  path: string;
  message: string;
}

export function validateFormDefinition(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isObject(input)) return [{ path: '$', message: 'Form must be an object' }];
  const form = input as Record<string, unknown>;

  if (typeof form.version !== 'number' || !Number.isInteger(form.version) || form.version < 1) {
    issues.push({ path: '$.version', message: 'version must be a positive integer' });
  }
  if (typeof form.id !== 'string' || !form.id.trim()) issues.push({ path: '$.id', message: 'id is required' });
  if (typeof form.title !== 'string' || !form.title.trim()) issues.push({ path: '$.title', message: 'title is required' });
  if (!Array.isArray(form.fields)) {
    issues.push({ path: '$.fields', message: 'fields must be an array' });
    return issues;
  }

  const ids = new Set<string>();
  form.fields.forEach((f, i) => validateField(f, `$.fields[${i}]`, ids, issues));
  return issues;
}

function validateField(input: unknown, path: string, ids: Set<string>, issues: ValidationIssue[]) {
  if (!isObject(input)) { issues.push({ path, message: 'field must be an object' }); return; }
  const f = input as Record<string, unknown>;
  if (typeof f.id !== 'string' || !f.id.trim()) issues.push({ path: `${path}.id`, message: 'id is required' });
  else if (ids.has(f.id)) issues.push({ path: `${path}.id`, message: `duplicate id "${f.id}"` });
  else ids.add(f.id);

  if (typeof f.element !== 'string' || !ELEMENTS.has(f.element)) {
    issues.push({ path: `${path}.element`, message: 'unknown or missing element' });
    return;
  }
  if (typeof f.label !== 'string' || !f.label.trim()) issues.push({ path: `${path}.label`, message: 'label is required' });

  if (['dropdown', 'radio', 'checkboxes'].includes(f.element)) {
    if (!Array.isArray(f.options) || f.options.length === 0) {
      issues.push({ path: `${path}.options`, message: 'options must be a non-empty array' });
    } else {
      f.options.forEach((o, oi) => { if (!isValidOption(o)) issues.push({ path: `${path}.options[${oi}]`, message: 'option must be string or {label,value}' }); });
    }
  }
  if (f.element === 'file') {
    if (f.maxSizeMB !== undefined && (typeof f.maxSizeMB !== 'number' || f.maxSizeMB <= 0)) {
      issues.push({ path: `${path}.maxSizeMB`, message: 'maxSizeMB must be a positive number' });
    }
  }
}

function isValidOption(o: unknown): o is FieldOption {
  if (typeof o === 'string') return true;
  return isObject(o) && typeof (o as any).label === 'string' && typeof (o as any).value === 'string';
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function assertFormDefinition(input: unknown): FormDefinition {
  const issues = validateFormDefinition(input);
  if (issues.length) {
    throw new Error(`Invalid form definition:\n${issues.map(i => `${i.path}: ${i.message}`).join('\n')}`);
  }
  return input as FormDefinition;
}

export function getAnswerableFields(form: FormDefinition): FormField[] {
  return form.fields.filter(f => f.element !== 'section');
}
