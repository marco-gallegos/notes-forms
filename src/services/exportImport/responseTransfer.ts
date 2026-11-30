import type { FormDefinition, ResponseExportEnvelope, ResponseRecord } from '../../engine/schema/types';
import { createId, nowIso } from '../../utils/id';

export function exportResponse(form: FormDefinition, response: ResponseRecord): ResponseExportEnvelope {
  return {
    kind: 'form-response',
    exportVersion: 1,
    exportedAt: nowIso(),
    app: { name: 'notes-forms', schema: 'simple-form-v1' },
    form: { id: form.id, version: form.version, title: form.title, snapshot: form },
    response,
  };
}

export function parseResponseImport(data: unknown): ResponseExportEnvelope {
  if (!data || typeof data !== 'object') throw new Error('Invalid response file');
  const env = data as any;
  if (env.kind !== 'form-response') throw new Error('Not a form-response export file');
  if (!env.response || typeof env.response !== 'object') throw new Error('Missing response payload');
  if (typeof env.response.formId !== 'string') throw new Error('Missing response.formId');
  if (typeof env.response.answers !== 'object' || env.response.answers === null) throw new Error('Missing response.answers');
  return env as ResponseExportEnvelope;
}

export function responseToEditableCopy(env: ResponseExportEnvelope): ResponseRecord {
  const r = env.response;
  const now = nowIso();
  return {
    ...r,
    id: createId(),
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    submittedAt: null,
    source: { kind: 'import', importedFromResponseId: r.id ?? null },
  };
}
