import type { QType } from '../documents/model';
export type { QType };
export type L = { en: string; ar: string };
export interface Opt { value: string; en: string; ar: string }
export interface Col { key: string; en: string; ar: string }
/** Where an answer lands in the system. Every question MUST have one — no disconnected questions. */
export type Target =
  | { kind: 'brief'; key: string }          // a field of the existing Business Brief form (see brief-import/prefill QUESTIONS)
  | { kind: 'contact'; key: string }        // client contact / onboarding client info
  | { kind: 'legal'; key: string }          // business legal profile
  | { kind: 'audience'; key: string }       // audience segment
  | { kind: 'competitor' }                  // competitor names
  | { kind: 'extra' };                      // supplementary brief answer, stored on the client's questionnaire response and shown in the Brief
export interface Question {
  id: string; section: string; type: QType; text: L; help?: L; example?: L; required: boolean; options?: Opt[]; columns?: Col[];
  /** Included only when one of these service ids is selected (or a business-type tag `biz:ecommerce`). Empty = core question. */
  services?: string[]; group?: string; target: Target; hidden?: boolean; custom?: boolean; order: number;
}
export interface SectionDef { id: string; title: L; order: number; hidden?: boolean; intro?: L }
export interface QTemplate { id: string; name: string; sections: SectionDef[]; questions: Question[]; builtin?: boolean; updatedAt?: string }
export type Answer = string | number | boolean | string[] | Record<string, string>[] | null;
export interface GenContext { serviceIds: string[]; businessType?: string; known: Record<string, unknown>; mode: 'all' | 'unanswered' }
export interface GenSection { id: string; title: L; intro?: L; questions: Question[] }
