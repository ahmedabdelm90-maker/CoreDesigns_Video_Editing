import { z } from 'zod';

/** ---------- Extraction model (output of the extraction layer; independent from any AI logic) ---------- */
export const DOC_CATEGORIES = ['brief', 'catalog', 'priceList', 'customerResearch', 'competitor', 'strategy', 'salesReport', 'brandGuidelines', 'marketingReport', 'financial', 'other'] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];

export interface SourceRef { page?: number; paragraph?: number; sheet?: string; cell?: string; row?: number }
export type BlockKind = 'heading' | 'paragraph' | 'list' | 'qa' | 'row';
export interface Block { id: string; kind: BlockKind; level?: number; text: string; ref: SourceRef; flagged?: boolean }
export interface Table { id: string; name?: string; ref: SourceRef; headers: string[]; rows: string[][]; /** 1-based sheet row number of every data row (for cell references) */ rowNums: number[]; /** column offset (0 = column A) */ colOffset: number }
export type ExtractStatus = 'ok' | 'partial' | 'scanned' | 'unreadable' | 'unsupported' | 'empty';
export interface ExtractedDoc {
  id: string; name: string; ext: string; size: number; category: DocCategory;
  status: ExtractStatus; message?: string; pages?: number; sheets?: string[];
  blocks: Block[]; tables: Table[]; warnings: string[];
}

/** ---------- Analysis model ---------- */
export const ENTITY_TYPES = ['business', 'offer', 'audience', 'competitor', 'revenueStream'] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];
export const EXTRACTION_STATUS = ['directly', 'inferred', 'missing', 'conflicting', 'review'] as const;
export type ExtractionStatus = (typeof EXTRACTION_STATUS)[number];
export type Decision = 'pending' | 'accepted' | 'rejected';
export type Confidence = 'high' | 'medium' | 'low';

export const sourceSchema = z.object({
  docId: z.string(), docName: z.string().optional(), page: z.number().optional(), paragraph: z.number().optional(), sheet: z.string().optional(), cell: z.string().optional(), row: z.number().optional(),
  excerpt: z.string().max(600),
});
export type Source = z.infer<typeof sourceSchema>;

export const proposalSchema = z.object({
  id: z.string().optional(),
  entityType: z.enum(ENTITY_TYPES), entityId: z.string().min(1), fieldId: z.string().min(1), section: z.string().optional(),
  proposedValue: z.union([z.string(), z.number(), z.array(z.string())]),
  source: sourceSchema,
  status: z.enum(EXTRACTION_STATUS), confidence: z.enum(['high', 'medium', 'low']).optional(), requiresReview: z.boolean().optional(),
  note: z.string().optional(),
});
export const proposedEntitySchema = z.object({ id: z.string().min(1), entityType: z.enum(ENTITY_TYPES), name: z.string().min(1), kind: z.string().optional(), categoryName: z.string().optional(), scope: z.enum(['business', 'product']).optional() });
/** What any analysis provider (local rules, remote AI) must return. Everything is validated against it before it reaches the UI. */
export const analysisResultSchema = z.object({ entities: z.array(proposedEntitySchema), proposals: z.array(proposalSchema), warnings: z.array(z.string()).optional() });
export type AnalysisResult = z.infer<typeof analysisResultSchema>;

export interface Alt { value: string | number | string[]; source: Source }
export interface Proposal {
  id: string; entityType: EntityType; entityId: string; fieldId: string; section?: string;
  proposedValue: string | number | string[]; source: Source; alternatives: Alt[];
  status: ExtractionStatus; confidence: Confidence; requiresReview: boolean; note?: string;
  decision: Decision; edited?: boolean;
}
export type EntityAction = 'create' | 'merge' | 'skip';
export interface ProposedEntity {
  id: string; entityType: EntityType; name: string; kind?: string; categoryName?: string; scope?: 'business' | 'product';
  sourceDocIds: string[]; matchId?: string; matchName?: string; action: EntityAction; renamedTo?: string;
}
export interface ChangeLogEntry { col: string; id: string; action: 'create' | 'update'; before?: Record<string, unknown>; after: Record<string, unknown>; label?: string }
export type MergeMode = 'fill' | 'review' | 'selected';
export type ImportStatus = 'draft' | 'analyzed' | 'committed' | 'rolledBack';
export interface GapAnswer { questionId: string; value: string; savedAt: string }
export interface ImportRecord {
  id: string; clientId: string; createdAt: string; updatedAt: string; status: ImportStatus; mode: MergeMode;
  provider: 'local' | 'remote'; providerLabel: string;
  instructions?: string; files: { id: string; name: string; ext: string; size: number; category: DocCategory; status: ExtractStatus; message?: string; blocks: number; tables: number }[];
  entities: ProposedEntity[]; proposals: Proposal[]; warnings: string[]; gapAnswers: GapAnswer[];
  selectedSections?: string[]; changeLog: ChangeLogEntry[]; committedAt?: string; rolledBackAt?: string; userName?: string;
  stats?: { accepted: number; rejected: number; edited: number };
  [k: string]: unknown;
}
