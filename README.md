# Notes Forms

Simple local-first form UI engine built with React + TypeScript + Vite.

## What it does

- Renders forms from a **simple JSON schema** (`version`, `id`, `title`, `fields[]`, each field has `element`, `id`, `label`, ...).
- Supports multiple embedded forms, with a `FormSource` abstraction so an API source can be added later.
- Stores responses in browser local DB: **IndexedDB primary**, **localStorage fallback** (auto-detected via probe).
- Exports a single response as JSON with metadata (for notes).
- Imports a single response JSON as a **new editable copy**.
- Full DB backup export/import. Import asks for **MERGE** or **REPLACE**.

## Run

```bash
bun install
bun dev
```

Build/lint:

```bash
bun run build
bun run lint
```

## Form schema (simple)

```json
{
  "version": 1,
  "id": "candidate-interview",
  "title": "Candidate Interview",
  "description": "Optional description",
  "capabilities": ["localSave", "exportJson", "importResponse", "dbBackup"],
  "fields": [
    { "element": "section", "id": "basics", "label": "Basics" },
    { "element": "short_text", "id": "name", "label": "Name", "required": true },
    { "element": "dropdown", "id": "role", "label": "Role", "options": ["Frontend", "Backend"] },
    { "element": "file", "id": "resume", "label": "Resume", "accept": [".pdf"], "multiple": false, "maxSizeMB": 5 }
  ]
}
```

## Supported elements

`section`, `short_text`, `long_text`, `email`, `phone`, `url`, `number`, `date`, `time`, `dropdown`, `radio`, `checkboxes`, `boolean`, `rating`, `scale`, `file`.

## Data formats

### Response export (`kind: "form-response"`)

Contains export metadata, form snapshot, and response record (`id`, `formId`, `formVersion`, timestamps, status, answers, source).

### DB backup (`kind: "db-backup"`)

Contains all response records. Import prompts:
- **MERGE**: upsert by response id; newer `updatedAt` wins.
- **REPLACE**: clears local responses before restore (confirmation required).

## File widget notes

- Files are stored as data URLs in response answers for portability/export.
- IndexedDB is preferred for larger payloads; localStorage fallback has tighter limits.
- Keep attachments small, especially when using fallback/local export.

## Extending

- Add widgets in `src/engine/render/FieldRenderer.tsx` and schema types/validation.
- Add embedded forms in `src/forms/*.json` and register in `src/forms/index.ts`.
- Future API source: implement `FormSource` in `src/services/formSource/`.

## TODO for me

- [ ] Enable GitHub Pages for this **private** repo: Settings -> Pages -> Source: **GitHub Actions** (already configured in `.github/workflows/deploy-pages.yml`).
- [ ] After first deploy, test public site URL: `https://marco-gallegos.github.io/notes-forms/`.
- [ ] Add/edit embedded interview forms in `src/forms/*.json` and register in `src/forms/index.ts`.
- [ ] Add conditional logic / `visibleIf` support when needed for interviews.
- [ ] Consider optional API form source (`ApiFormSource`) implementing `FormSource`.
- [ ] Improve attachment handling and export size warnings for large files.
- [ ] Add tests for schema validation, storage adapters, and import/merge logic.
