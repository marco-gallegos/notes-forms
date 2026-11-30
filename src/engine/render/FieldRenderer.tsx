import { useRef } from 'react';
import type { AnswerValue, FileAnswer, FormField } from '../schema/types';
import { normalizeOptions } from '../registry/fieldHelpers';
import { fileToAnswer, formatBytes } from '../../utils/files';

interface Props {
  field: FormField;
  value: AnswerValue;
  error?: string;
  onChange: (id: string, value: AnswerValue) => void;
  storageKind?: 'indexeddb' | 'localstorage';
}

export function FieldRenderer({ field, value, error, onChange, storageKind }: Props) {
  if (field.element === 'section') {
    return (
      <div className="field-section">
        <h3>{field.label}</h3>
        {field.description && <p className="muted">{field.description}</p>}
      </div>
    );
  }

  const id = `field-${field.id}`;
  const common = { id, disabled: field.disabled, 'aria-describedby': error ? `${id}-err` : field.helpText ? `${id}-help` : undefined };

  return (
    <div className={`field ${error ? 'field-error' : ''}`}>
      <label className="field-label" htmlFor={field.element === 'radio' || field.element === 'checkboxes' || field.element === 'boolean' ? undefined : id}>
        {field.label}{field.required ? <span className="req"> *</span> : null}
      </label>

      {renderInput(field, value, onChange, common, storageKind)}

      {field.helpText && <div id={`${id}-help`} className="help">{field.helpText}</div>}
      {error && <div id={`${id}-err`} className="error" role="alert">{error}</div>}
    </div>
  );
}

function renderInput(
  field: FormField,
  value: AnswerValue,
  onChange: (id: string, v: AnswerValue) => void,
  common: any,
  storageKind?: 'indexeddb' | 'localstorage',
) {
  const set = (v: AnswerValue) => onChange(field.id, v);
  switch (field.element) {
    case 'short_text':
    case 'email':
    case 'phone':
    case 'url':
      return <input {...common} className="input" type={field.element === 'short_text' ? 'text' : field.element} value={String(value ?? '')} placeholder={field.placeholder} maxLength={field.maxLength} onChange={e => set(e.target.value)} />;
    case 'long_text':
      return <textarea {...common} className="input" value={String(value ?? '')} placeholder={field.placeholder} rows={field.rows ?? 4} maxLength={field.maxLength} onChange={e => set(e.target.value)} />;
    case 'number':
      return <input {...common} className="input" type="number" value={value === '' || value === null ? '' : Number(value)} placeholder={field.placeholder} min={field.min} max={field.max} step={field.step} onChange={e => set(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'date':
      return <input {...common} className="input" type="date" value={String(value ?? '')} min={field.min} max={field.max} onChange={e => set(e.target.value)} />;
    case 'time':
      return <input {...common} className="input" type="time" value={String(value ?? '')} min={field.min} max={field.max} onChange={e => set(e.target.value)} />;
    case 'dropdown': {
      const opts = normalizeOptions(field.options);
      return (
        <select {...common} className="input" value={String(value ?? '')} onChange={e => set(e.target.value)}>
          <option value="">{field.placeholder ?? 'Select...'}</option>
          {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    }
    case 'radio': {
      const opts = normalizeOptions(field.options);
      return (
        <div className="choice-group" role="radiogroup" aria-label={field.label}>
          {opts.map(o => (
            <label key={o.value} className="choice">
              <input type="radio" name={field.id} checked={value === o.value} disabled={field.disabled} onChange={() => set(o.value)} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      );
    }
    case 'checkboxes': {
      const opts = normalizeOptions(field.options);
      const arr = Array.isArray(value) ? value as string[] : [];
      return (
        <div className="choice-group" role="group" aria-label={field.label}>
          {opts.map(o => {
            const checked = arr.includes(o.value);
            return (
              <label key={o.value} className="choice">
                <input type="checkbox" checked={checked} disabled={field.disabled} onChange={() => set(checked ? arr.filter(v => v !== o.value) : [...arr, o.value])} />
                <span>{o.label}</span>
              </label>
            );
          })}
        </div>
      );
    }
    case 'boolean':
      return (
        <label className="choice">
          <input {...common} type="checkbox" checked={value === true} onChange={e => set(e.target.checked)} />
          <span>{value === true ? (field.trueLabel ?? 'Yes') : (field.falseLabel ?? 'No')}</span>
        </label>
      );
    case 'rating':
    case 'scale': {
      const min = field.min ?? 1;
      const max = field.max ?? 5;
      const nums = [];
      for (let i = min; i <= max; i++) nums.push(i);
      const current = value === '' || value === null ? null : Number(value);
      return (
        <div>
          <div className="rating-row" role="radiogroup" aria-label={field.label}>
            {nums.map(n => (
              <button type="button" key={n} className={`rating-btn ${current === n ? 'active' : ''}`} onClick={() => set(n)} disabled={field.disabled}>{n}</button>
            ))}
            {current !== null && <button type="button" className="rating-btn clear" onClick={() => set('')} disabled={field.disabled}>Clear</button>}
          </div>
          {(field.minLabel || field.maxLabel) && <div className="scale-labels"><span>{field.minLabel}</span><span>{field.maxLabel}</span></div>}
        </div>
      );
    }
    case 'file':
      return <FileInput field={field} value={value} onChange={set} storageKind={storageKind} />;
    default:
      return <div className="error">Unsupported field: {(field as any).element}</div>;
  }
}

function FileInput({ field, value, onChange, storageKind }: { field: Extract<FormField, { element: 'file' }>, value: AnswerValue, onChange: (v: AnswerValue) => void, storageKind?: 'indexeddb' | 'localstorage' }) {
  const ref = useRef<HTMLInputElement>(null);
  const files = Array.isArray(value) ? value as FileAnswer[] : [];
  const limitMB = field.maxSizeMB ?? (storageKind === 'localstorage' ? 1 : 10);
  const accept = field.accept?.join(',');

  async function handleFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      if (file.size > limitMB * 1024 * 1024) {
        alert(`${file.name} is too large. Max ${limitMB}MB${storageKind === 'localstorage' ? ' (localStorage fallback)' : ''}.`);
        continue;
      }
      next.push(await fileToAnswer(file));
    }
    onChange(field.multiple ? next : next.slice(-1));
    if (ref.current) ref.current.value = '';
  }

  return (
    <div>
      <input ref={ref} className="input" type="file" accept={accept} multiple={field.multiple} disabled={field.disabled} onChange={e => void handleFiles(e.target.files)} />
      {storageKind === 'localstorage' && <div className="help">LocalStorage fallback: keep files small (recommended &le; {limitMB}MB each).</div>}
      {files.length > 0 && (
        <ul className="file-list">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="file-item">
              <span>{f.name} <span className="muted">({formatBytes(f.size)})</span></span>
              <button type="button" className="link-btn" onClick={() => onChange(files.filter((_, idx) => idx !== i))}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
