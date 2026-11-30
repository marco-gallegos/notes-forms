import { assertFormDefinition } from '../../engine/schema/validate';
import type { FormDefinition, FormSummary } from '../../engine/schema/types';
import type { FormSource } from './types';
import { embeddedForms } from '../../forms';

export class EmbeddedFormSource implements FormSource {
  private forms: FormDefinition[];

  constructor() {
    this.forms = embeddedForms.map(f => assertFormDefinition(f));
  }

  async listForms(): Promise<FormSummary[]> {
    return this.forms.map(f => ({
      id: f.id,
      title: f.title,
      description: f.description,
      version: f.version,
      fieldCount: f.fields.filter(x => x.element !== 'section').length,
    }));
  }

  async getForm(id: string): Promise<FormDefinition> {
    const form = this.forms.find(f => f.id === id);
    if (!form) throw new Error(`Form not found: ${id}`);
    return form;
  }
}
