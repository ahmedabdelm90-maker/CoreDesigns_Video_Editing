import type { DB } from '@/repositories';
import type { AnalysisResult, ExtractedDoc, Proposal, ProposedEntity } from '../types';
import { analysisResultSchema } from '../types';
import { walkDocument } from './local';
import { consolidate } from './consolidate';
import { compareWithExisting } from '../merge';
import { computeGaps, type Question } from '../gaps';

export type Stage = 'reading' | 'extracting' | 'offers' | 'audience' | 'mapping' | 'gaps' | 'ready';
export const STAGES: Stage[] = ['reading', 'extracting', 'offers', 'audience', 'mapping', 'gaps', 'ready'];
export interface PipelineOut { entities: ProposedEntity[]; proposals: Proposal[]; warnings: string[]; gaps: Question[]; alreadyKnown: number; unmapped: number; provider: 'local' | 'remote' }
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * Runs the analysis in real, separate steps; `onStage` fires when a step has actually completed (not on a timer).
 * `remote` supplies pre-fetched provider results (already schema-validated); otherwise the deterministic rule-based analyzer runs locally.
 */
export async function runAnalysis(docs: ExtractedDoc[], db: DB, clientId: string, onStage: (s: Stage, detail?: string) => void, remote?: AnalysisResult[], opts: { onboarding?: boolean } = {}): Promise<PipelineOut> {
  const readable = docs.filter((d) => ['ok', 'partial'].includes(d.status));
  onStage('extracting', `${readable.reduce((s, d) => s + d.blocks.length + d.tables.reduce((x, t) => x + t.rows.length, 0), 0)}`); await tick();
  let raw: AnalysisResult[]; let unmapped = 0;
  if (remote) raw = remote.map((r) => analysisResultSchema.parse(r));
  else { raw = []; for (const d of readable) { const r = walkDocument(d, opts); unmapped += r.unmapped; raw.push(r); } }
  const names = Object.fromEntries(docs.map((d) => [d.id, d.name]));
  const c = consolidate(raw, names);
  onStage('offers', `${c.entities.filter((e) => e.entityType === 'offer').length}`); await tick();
  onStage('audience', `${c.entities.filter((e) => e.entityType === 'audience').length}`); await tick();
  const cmp = compareWithExisting(db, clientId, c.entities, c.proposals);
  onStage('mapping', `${cmp.proposals.length}`); await tick();
  const gaps = computeGaps(db, clientId, cmp.entities, cmp.proposals);
  onStage('gaps', `${gaps.length}`); await tick();
  onStage('ready');
  return { entities: cmp.entities, proposals: cmp.proposals, warnings: c.warnings, gaps, alreadyKnown: cmp.alreadyKnown, unmapped, provider: remote ? 'remote' : 'local' };
}
