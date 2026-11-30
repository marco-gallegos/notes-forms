import candidateInterview from './candidate-interview.json';
import feedback from './feedback.json';
import type { FormDefinition } from '../engine/schema/types';

export const embeddedForms: FormDefinition[] = [
  candidateInterview as FormDefinition,
  feedback as FormDefinition,
];
