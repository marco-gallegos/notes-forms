import type { FormDefinition, FormSummary } from '../../engine/schema/types';

export interface FormSource {
  listForms(): Promise<FormSummary[]>;
  getForm(id: string): Promise<FormDefinition>;
}
