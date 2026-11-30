import { useEffect, useMemo, useRef, useState } from 'react';
import { FormRenderer } from '../engine/render/FormRenderer';
import type { Answers, FormDefinition, ImportMode, ResponseRecord } from '../engine/schema/types';
import { EmbeddedFormSource } from '../services/formSource/embeddedFormSource';
import { parseDbBackup } from '../services/exportImport/dbBackup';
import { exportResponse, parseResponseImport, responseToEditableCopy } from '../services/exportImport/responseTransfer';
import { getStorage } from '../services/storage/storageFactory';
import type { StorageAdapter } from '../services/storage/types';
import { downloadJson, readJsonFile } from '../utils/download';
import { createId, nowIso } from '../utils/id';

type View = 'forms' | 'responses' | 'data';

export function App() {
  const source = useMemo(() => new EmbeddedFormSource(), []);
  const [storage, setStorage] = useState<StorageAdapter | null>(null);
  const [forms, setForms] = useState<FormDefinition[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string>('');
  const [responses, setResponses] = useState<ResponseRecord[]>([]);
  const [editing, setEditing] = useState<ResponseRecord | null>(null);
  const [view, setView] = useState<View>('forms');
  const [status, setStatus] = useState<string>('');
  const [error, setError] = useState<string>('');
  const importRespRef = useRef<HTMLInputElement>(null);
  const importDbRef = useRef<HTMLInputElement>(null);

  const selectedForm = forms.find(f => f.id === selectedFormId) ?? forms[0];

  async function refreshResponses(s = storage, formId = selectedForm?.id) {
    if (!s || !formId) return;
    setResponses(await s.getResponses(formId));
  }

  useEffect(() => {
    void (async () => {
      try {
        const [s, summaries] = await Promise.all([getStorage(), source.listForms()]);
        const full = await Promise.all(summaries.map(x => source.getForm(x.id)));
        setStorage(s);
        setForms(full);
        const first = full[0]?.id ?? '';
        setSelectedFormId(first);
        if (first) setResponses(await s.getResponses(first));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [source]);

  async function selectForm(formId: string) {
    setSelectedFormId(formId);
    setEditing(null);
    setView('forms');
    if (storage) setResponses(await storage.getResponses(formId));
  }

  function notify(msg: string) { setStatus(msg); setTimeout(() => setStatus(''), 3500); }
  function fail(e: unknown) { setError(e instanceof Error ? e.message : String(e)); }

  async function saveResponse(statusKind: 'draft' | 'submitted', answers: Answers) {
    if (!storage || !selectedForm) return;
    const now = nowIso();
    const record: ResponseRecord = editing ? {
      ...editing, answers, status: statusKind, updatedAt: now,
      submittedAt: statusKind === 'submitted' ? now : editing.submittedAt,
    } : {
      id: createId(), formId: selectedForm.id, formVersion: selectedForm.version, formTitle: selectedForm.title,
      status: statusKind, createdAt: now, updatedAt: now, submittedAt: statusKind === 'submitted' ? now : null,
      answers, source: { kind: 'local' },
    };
    await storage.saveResponse(record);
    setEditing(record);
    await refreshResponses();
  }

  async function exportCurrent(answers: Answers) {
    if (!selectedForm) return;
    const now = nowIso();
    const record: ResponseRecord = editing ?? {
      id: createId(), formId: selectedForm.id, formVersion: selectedForm.version, formTitle: selectedForm.title,
      status: 'draft', createdAt: now, updatedAt: now, submittedAt: null, answers, source: { kind: 'local' },
    };
    downloadJson(`response-${selectedForm.id}-${Date.now()}.json`, exportResponse(selectedForm, { ...record, answers, updatedAt: now }));
  }

  async function onImportResponse(file: File | null) {
    if (!file || !storage) return;
    try {
      const env = parseResponseImport(await readJsonFile(file));
      const target = forms.find(f => f.id === env.response.formId);
      if (!target) throw new Error(`No local form found for formId "${env.response.formId}". Import the matching form definition first.`);
      const copy = responseToEditableCopy(env);
      await storage.saveResponse(copy);
      setSelectedFormId(target.id);
      setEditing(copy);
      setView('forms');
      await storage.getResponses(target.id).then(setResponses);
      notify('Response imported as a new editable copy.');
    } catch (e) { fail(e); }
    finally { if (importRespRef.current) importRespRef.current.value = ''; }
  }

  async function onImportDb(file: File | null) {
    if (!file || !storage) return;
    try {
      const backup = parseDbBackup(await readJsonFile(file));
      const modeStr = window.prompt(`Import DB backup (${backup.responses.length} responses).\nType MERGE to merge by id (newer updatedAt wins), or REPLACE to replace all local data.`, 'MERGE');
      if (!modeStr) return;
      const normalized = modeStr.trim().toLowerCase();
      if (normalized !== 'merge' && normalized !== 'replace') { notify('Import cancelled: type MERGE or REPLACE.'); return; }
      if (normalized === 'replace') {
        const ok = window.confirm('REPLACE will delete all local responses before restore. Continue?');
        if (!ok) return;
      }
      const result = await storage.importDatabase(backup, normalized as ImportMode);
      await refreshResponses();
      notify(`DB import (${normalized}): +${result.added} added, ~${result.updated} updated, =${result.skipped} skipped, !${result.invalid} invalid.`);
    } catch (e) { fail(e); }
    finally { if (importDbRef.current) importDbRef.current.value = ''; }
  }

  async function exportDb() {
    if (!storage) return;
    downloadJson(`notes-forms-db-backup-${Date.now()}.json`, await storage.exportDatabase());
    notify('Full DB backup downloaded.');
  }

  async function deleteResponse(id: string) {
    if (!storage) return;
    if (!window.confirm('Delete this response?')) return;
    await storage.deleteResponse(id);
    if (editing?.id === id) setEditing(null);
    await refreshResponses();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Notes Forms</h1>
          <p className="muted">Simple JSON form engine - local-first, exportable.</p>
        </div>
        <div className="topbar-right">
          <span className="pill">Storage: {storage?.kind ?? '...'}</span>
          <nav className="nav">
            {(['forms', 'responses', 'data'] as View[]).map(v => (
              <button key={v} className={`btn tab ${view === v ? 'active' : ''}`} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>
            ))}
          </nav>
        </div>
      </header>

      {error && <div className="notice error-notice"><span>{error}</span><button className="link-btn" onClick={() => setError('')}>dismiss</button></div>}
      {status && <div className="notice">{status}</div>}

      <div className="layout">
        <aside className="sidebar">
          <h3>Forms</h3>
          {forms.map(f => (
            <button key={f.id} className={`form-item ${selectedForm?.id === f.id ? 'active' : ''}`} onClick={() => void selectForm(f.id)}>
              <div className="form-item-title">{f.title}</div>
              <div className="muted small">{f.fields.filter(x => x.element !== 'section').length} fields · v{f.version}</div>
            </button>
          ))}
        </aside>

        <main className="main">
          {!selectedForm && <div className="notice">No forms found.</div>}

          {selectedForm && view === 'forms' && (
            <FormRenderer
              key={`${selectedForm.id}-${editing?.id ?? 'new'}`}
              form={selectedForm}
              initialRecord={editing}
              storageKind={storage?.kind}
              onSaveDraft={a => saveResponse('draft', a).then(() => notify('Draft saved locally.'))}
              onSubmit={a => saveResponse('submitted', a).then(() => notify('Response saved.'))}
              onExport={exportCurrent}
            />
          )}

          {selectedForm && view === 'responses' && (
            <section className="panel">
              <div className="panel-head">
                <h2>Responses - {selectedForm.title}</h2>
                <button className="btn secondary" onClick={() => { setEditing(null); setView('forms'); }}>New response</button>
              </div>
              {responses.length === 0 ? <p className="muted">No responses yet.</p> : (
                <table className="table">
                  <thead><tr><th>Status</th><th>Updated</th><th>ID</th><th></th></tr></thead>
                  <tbody>
                    {responses.map(r => (
                      <tr key={r.id}>
                        <td><span className={`pill ${r.status}`}>{r.status}</span></td>
                        <td>{new Date(r.updatedAt).toLocaleString()}</td>
                        <td className="mono small">{r.id.slice(0, 8)}</td>
                        <td className="row-actions">
                          <button className="link-btn" onClick={() => { setEditing(r); setView('forms'); }}>Edit</button>
                          <button className="link-btn" onClick={() => downloadJson(`response-${r.formId}-${r.id.slice(0,8)}.json`, exportResponse(selectedForm, r))}>Download</button>
                          <button className="link-btn danger" onClick={() => void deleteResponse(r.id)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {view === 'data' && (
            <section className="panel">
              <h2>Data / Backup</h2>
              <p className="muted">Storage adapter: <strong>{storage?.kind ?? 'unknown'}</strong>. IndexedDB is preferred; localStorage is used as fallback.</p>
              <div className="data-grid">
                <div className="data-card">
                  <h3>Full DB Export</h3>
                  <p className="muted">Download all local responses as a backup JSON.</p>
                  <button className="btn primary" onClick={() => void exportDb()}>Export DB Backup</button>
                </div>
                <div className="data-card">
                  <h3>Full DB Import</h3>
                  <p className="muted">Import backup. You will be asked to MERGE or REPLACE.</p>
                  <input ref={importDbRef} type="file" accept="application/json" onChange={e => void onImportDb(e.target.files?.[0] ?? null)} />
                </div>
                <div className="data-card">
                  <h3>Import Response JSON</h3>
                  <p className="muted">Imports a single response export as a new editable copy.</p>
                  <input ref={importRespRef} type="file" accept="application/json" onChange={e => void onImportResponse(e.target.files?.[0] ?? null)} />
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
