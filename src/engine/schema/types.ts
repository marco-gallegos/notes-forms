export type FormElement =
  | 'section'
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'url'
  | 'number'
  | 'date'
  | 'time'
  | 'dropdown'
  | 'radio'
  | 'checkboxes'
  | 'boolean'
  | 'rating'
  | 'scale'
  | 'file';

export interface OptionObject {
  label: string;
  value: string;
}

export type FieldOption = string | OptionObject;

export interface BaseField {
  id: string;
  element: FormElement;
  label: string;
  required?: boolean;
  helpText?: string;
  placeholder?: string;
  defaultValue?: unknown;
  disabled?: boolean;
}

export interface SectionField extends BaseField {
  element: 'section';
  description?: string;
}

export interface TextField extends BaseField {
  element: 'short_text' | 'long_text' | 'email' | 'phone' | 'url';
  maxLength?: number;
  pattern?: string;
  rows?: number;
}

export interface NumberField extends BaseField {
  element: 'number';
  min?: number;
  max?: number;
  step?: number;
}

export interface DateTimeField extends BaseField {
  element: 'date' | 'time';
  min?: string;
  max?: string;
}

export interface ChoiceField extends BaseField {
  element: 'dropdown' | 'radio' | 'checkboxes';
  options: FieldOption[];
  minSelected?: number;
  maxSelected?: number;
}

export interface BooleanField extends BaseField {
  element: 'boolean';
  trueLabel?: string;
  falseLabel?: string;
}

export interface RatingField extends BaseField {
  element: 'rating' | 'scale';
  min?: number;
  max?: number;
  minLabel?: string;
  maxLabel?: string;
}

export interface FileField extends BaseField {
  element: 'file';
  accept?: string[];
  multiple?: boolean;
  maxSizeMB?: number;
}

export type FormField =
  | SectionField
  | TextField
  | NumberField
  | DateTimeField
  | ChoiceField
  | BooleanField
  | RatingField
  | FileField;

export interface FormDefinition {
  version: number;
  id: string;
  title: string;
  description?: string;
  capabilities?: string[];
  fields: FormField[];
}

export interface FormSummary {
  id: string;
  title: string;
  description?: string;
  version: number;
  fieldCount: number;
}

export type AnswerValue = string | number | boolean | string[] | FileAnswer[] | null;

export interface FileAnswer {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
}

export type Answers = Record<string, AnswerValue>;

export type ResponseStatus = 'draft' | 'submitted';

export interface ResponseRecord {
  id: string;
  formId: string;
  formVersion: number;
  formTitle: string;
  status: ResponseStatus;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  answers: Answers;
  source: {
    kind: 'local' | 'import';
    importedFromResponseId?: string | null;
  };
}

export interface ResponseExportEnvelope {
  kind: 'form-response';
  exportVersion: 1;
  exportedAt: string;
  app: { name: string; schema: string };
  form: { id: string; version: number; title: string; snapshot: FormDefinition };
  response: ResponseRecord;
}

export interface DatabaseBackupEnvelope {
  kind: 'db-backup';
  exportVersion: 1;
  exportedAt: string;
  storageKind: 'indexeddb' | 'localstorage';
  responses: ResponseRecord[];
}

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
  invalid: number;
  errors: string[];
}

export type ImportMode = 'merge' | 'replace';
