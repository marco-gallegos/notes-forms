import { useMemo, useState } from 'react';
import type { AnswerValue, Answers, FormDefinition, ResponseRecord } from '../schema/types';
import { defaultValueFor, isAnswerable } from '../registry/fieldHelpers';
import { FieldRenderer } from './FieldRenderer';
import { validateAnswers } from './validation';

interface Props {
  form: FormDefinition;
  initialRecord?: ResponseRecord | null;
  storageKind?: 'indexeddb' | 'localstorage';
  onSaveDraft: (answers: Answers) => Promise<void> | void;
  onSubmit: (answers: Answers) => Promise<void> | void;
  onExport: (answers: Answers) => Promise<void> | void;
}

export function FormRenderer({ form, initialRecord, storageKind, onSaveDraft, onSubmit, onExport }: Props) {
  const initial = useMemo(() => {
    const base: Answers = {};
    for (const f of form.fields) {
      if (!isAnswerable(f)) continue;
      base[f.id] = initialRecord?.answers?.[f.id] ?? defaultValueFor(f) as AnswerValue;
    }
    return base;
  }, [form, initialRecord]);

  const [answers, setAnswers] = useState<Answers>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function setAnswer(id: string, value: AnswerValue) {
    setAnswers(prev => ({ ...prev, [id]: value }));
    if (errors[id]) setErrors(prev => { const n = { ...prev }; delete n[id]; return n; });
  }

  async function wrap(name: string, fn: () => Promise<void> | void) {
    setBusy(name); setMessage(null);
    try { await fn(); }
    catch (e) { setMessage(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  }

  return (
    <form className="form-renderer" onSubmit={e => {
      e.preventDefault();
      const errs = validateAnswers(form.fields, answers);
      setErrors(errs);
      if (Object.keys(errs).length) { setMessage('Please fix validation errors.'); return; }
      void wrap('submit', async () => { await onSubmit(answers); setMessage('Response saved.'); });
    }}>
      <div className="form-header">
        <div>
          <h2>{form.title}</h2>
          {form.description && <p className="muted">{form.description}</p>}
        </div>
        {initialRecord && <div className="pill">Editing copy: {initialRecord.status}</div>}
      </div>

      <div className="fields">
        {form.fields.map(field => (
          <FieldRenderer key={field.id} field={field} value={answers[field.id] ?? defaultValueFor(field) as AnswerValue} error={errors[field.id]} onChange={setAnswer} storageKind={storageKind} />
        ))}
      </div>

      {message && <div className="notice">{message}</div>}

      <div className="actions">
        <button type="button" className="btn secondary" disabled={!!busy} onClick={() => void wrap('draft', async () => { await onSaveDraft(answers); setMessage('Draft saved locally.'); })}>
          {busy === 'draft' ? 'Saving...' : 'Save Draft'}
        </button>
        <button type="submit" className="btn primary" disabled={!!busy}>{busy === 'submit' ? 'Saving...' : 'Save Response'}</button>
        <button type="button" className="btn secondary" disabled={!!busy} onClick={() => void wrap('export', async () => { await onExport(answers); setMessage('Response JSON downloaded.'); })}>
          Export Response JSON
        </button>
      </div>
    </form>
  );
}
