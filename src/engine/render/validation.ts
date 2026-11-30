import type { AnswerValue, FileAnswer, FormField } from '../schema/types';
import { isAnswerable } from '../registry/fieldHelpers';

export function validateAnswers(fields: FormField[], answers: Record<string, AnswerValue>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (!isAnswerable(field)) continue;
    const value = answers[field.id];
    const err = validateField(field, value);
    if (err) errors[field.id] = err;
  }
  return errors;
}

function isEmpty(value: AnswerValue): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function validateField(field: FormField, value: AnswerValue): string | null {
  if (field.required && (field.element === 'boolean' ? value !== true && value !== false ? true : false : isEmpty(value))) {
    // boolean required means must be true? no - required means must be answered. For boolean, false is an answer.
    if (field.element === 'boolean') {
      if (value === null || value === undefined) return 'This field is required.';
    } else {
      return 'This field is required.';
    }
  }
  if (isEmpty(value)) return null;

  if ((field.element === 'short_text' || field.element === 'long_text' || field.element === 'email' || field.element === 'phone' || field.element === 'url') && typeof value === 'string') {
    if (field.maxLength && value.length > field.maxLength) return `Max length is ${field.maxLength}.`;
    if (field.pattern) {
      try { if (!new RegExp(field.pattern).test(value)) return 'Invalid format.'; } catch { /* ignore bad pattern */ }
    }
    if (field.element === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email.';
    if (field.element === 'url') { try { new URL(value); } catch { return 'Enter a valid URL.'; } }
  }
  if (field.element === 'number' && value !== '') {
    const n = Number(value);
    if (Number.isNaN(n)) return 'Enter a valid number.';
    if (field.min !== undefined && n < field.min) return `Minimum is ${field.min}.`;
    if (field.max !== undefined && n > field.max) return `Maximum is ${field.max}.`;
  }
  if (field.element === 'checkboxes' && Array.isArray(value)) {
    if (field.minSelected && value.length < field.minSelected) return `Select at least ${field.minSelected}.`;
    if (field.maxSelected && value.length > field.maxSelected) return `Select at most ${field.maxSelected}.`;
  }
  if (field.element === 'file' && Array.isArray(value)) {
    const files = value as FileAnswer[];
    if (field.maxSizeMB) {
      const tooBig = files.find(f => f.size > field.maxSizeMB! * 1024 * 1024);
      if (tooBig) return `${tooBig.name} exceeds ${field.maxSizeMB}MB limit.`;
    }
  }
  return null;
}
