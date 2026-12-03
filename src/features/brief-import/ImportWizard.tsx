import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles, Upload, FileText, FileSpreadsheet, File as FileIcon, X, RotateCcw, Check, Loader2, AlertTriangle, Info, PenLine, History as HistoryIcon, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, Textarea } from '@/components/ui/input';
import { Progress } from '@/components/ui/misc';
import { useT, useClientId, useCan, useCollection } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { cn } from '@/lib/utils';
import { ACCEPT, LIMITS, extOf, extractDocument, validateFile } from './extraction';
import { DOC_CATEGORIES, type DocCategory, type ExtractedDoc, type ImportRecord, type AnalysisResult } from './types';
import { STAGES, runAnalysis, type Stage } from './analysis/pipeline';
import { aiEndpoint, analyzeRemote } from './analysis/remote';
import { emptyDb } from './prefill';
import { SummaryStep, OffersStep, ReviewStep } from './ReviewSteps';
import { GapsStep, ApproveStep, HistoryStep } from './FinishSteps';
import type { Rec } from '@/types';

export type StepId = 'method' | 'upload' | 'processing' | 'summary' | 'offers' | 'review' | 'gaps' | 'approve' | 'history';
const ORDER: StepId[] = ['method', 'upload', 'processing', 'summary', 'offers', 'review', 'gaps', 'approve', 'history'];
const CAT_LABEL: Record<DocCategory, [string, string]> = { brief: ['Business brief', 'بريف البيزنس'], catalog: ['Product catalog', 'كتالوج المنتجات'], priceList: ['Price list', 'قائمة أسعار'], customerResearch: ['Customer research', 'بحث العملاء'], competitor: ['Competitor analysis', 'تحليل المنافسين'], strategy: ['Marketing strategy', 'استراتيجية تسويق'], salesReport: ['Sales report', 'تقرير مبيعات'], brandGuidelines: ['Brand guidelines', 'إرشادات البراند'], marketingReport: ['Previous marketing report', 'تقرير تسويق سابق'], financial: ['Financial spreadsheet', 'شيت مالي'], other: ['Other', 'أخرى'] };

export interface FileItem { id: string; file: File; category: DocCategory; status: 'reading' | 'read' | 'error'; progress: number; error?: string; buf?: ArrayBuffer }
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const FileTypeIcon = ({ ext }: { ext: string }) => (ext === 'xlsx' || ext === 'csv' || ext === 'xls' ? <FileSpreadsheet size={18} className="text-success" /> : ext === 'pdf' ? <FileText size={18} className="text-danger" /> : ext === 'docx' || ext === 'doc' ? <FileText size={18} className="text-info" /> : <FileIcon size={18} className="text-muted" />);

export default function ImportWizard() {
  const { t } = useT(); const cid = useClientId()!; const nav = useNavigate(); const { can } = useCan();
  const [sp] = useSearchParams();
  const db = useData((s) => s.db); const create = useData((s) => s.create); const update = useData((s) => s.update);
  const team = useCollection('team'); const uid = useUI((s) => s.currentUserId);
  const [step, setStep] = useState<StepId>(sp.get('view') === 'history' ? 'history' : sp.get('mode') === 'ai' ? 'upload' : 'method');
  const [imp, setImp] = useState<ImportRecord | null>(null);
  const [items, setItems] = useState<FileItem[]>([]);
  const [docs, setDocs] = useState<ExtractedDoc[]>([]);
  const [instructions, setInstructions] = useState('');
  const [useRemote, setUseRemote] = useState(false); const [consent, setConsent] = useState(false);
  const canEdit = can('business', 'edit');
  const userName = team.find((m) => m.id === uid)?.name as string | undefined;

  // ---- persistence of the working import (excerpts + proposals only; the file bytes are never stored) ----
  const persisted = useRef<string | null>(null);
  const save = useCallback((r: ImportRecord) => { setImp(r); }, []);
  useEffect(() => {
    if (!imp) return; const snap = JSON.stringify(imp); if (persisted.current === snap) return; persisted.current = snap;
    const exists = useData.getState().db.briefImports.some((x) => x.id === imp.id);
    if (exists) update('briefImports', imp.id, { ...imp, updatedAt: undefined } as Partial<Rec>); else create('briefImports', imp as unknown as Rec);
  }, [imp, create, update]);

  const openImport = (r: ImportRecord) => { setImp(r); persisted.current = JSON.stringify(r); setDocs([]); setStep(r.status === 'committed' || r.status === 'rolledBack' ? 'approve' : 'summary'); };

  const retention = useUI((s) => s.importRetentionDays);
  useEffect(() => { // configurable retention: purge stored excerpts of imports that were never approved
    if (!retention) return; const cutoff = Date.now() - retention * 86400000;
    for (const r of useData.getState().db.briefImports) if (r.clientId === cid && r.status !== 'committed' && new Date(r.createdAt).getTime() < cutoff) useData.getState().remove('briefImports', r.id);
  }, [retention, cid]);

  const stepsShown = ORDER.filter((s) => s !== 'history');
  const idx = ORDER.indexOf(step);

  return (
    <div>
      <PageHeader icon={<Sparkles size={20} />} title={t('bi.title')} sub={t('bi.sub')}
        actions={<div className="flex gap-2"><Button variant="ghost" size="sm" onClick={() => setStep('history')}><HistoryIcon size={14} />{t('bi.hist.title')}</Button><Button variant="outline" size="sm" onClick={() => nav(`/c/${cid}/business`)}>{t('bi.nav.exit')}</Button></div>} />
      {step !== 'history' && (
        <ol className="no-print mb-5 flex gap-1 overflow-x-auto text-[12px]" aria-label="steps">
          {stepsShown.map((s, i) => (
            <li key={s} className={cn('flex items-center gap-1.5 whitespace-nowrap rounded-btn px-2.5 py-1.5', s === step ? 'bg-primary-soft/60 font-semibold text-primary dark:text-brand' : i < idx ? 'text-success' : 'text-muted')} aria-current={s === step ? 'step' : undefined}>
              <span className={cn('grid h-5 w-5 place-items-center rounded-full border text-[11px]', i < idx ? 'border-success bg-success/10' : 'border-line')}>{i < idx ? <Check size={11} /> : i + 1}</span>{t(`bi.step.${s}`)}
            </li>))}
        </ol>)}

      {!canEdit && step !== 'history' && <Card className="mb-4 border-warning/40"><CardBody className="flex items-center gap-2 text-sm text-warning"><AlertTriangle size={16} />{t('bi.mode.noPerm')}</CardBody></Card>}

      {step === 'method' && <MethodStep cid={cid} canEdit={canEdit} hasProfile={db.businessProfiles.some((b) => b.clientId === cid && (b.overview || b.model))} onAI={() => setStep('upload')} />}
      {step === 'upload' && <UploadStep items={items} setItems={setItems} instructions={instructions} setInstructions={setInstructions} useRemote={useRemote} setUseRemote={setUseRemote} consent={consent} setConsent={setConsent} canEdit={canEdit} onStart={() => setStep('processing')} />}
      {step === 'processing' && <ProcessingStep cid={cid} items={items} instructions={instructions} remote={useRemote && consent && !!aiEndpoint()} userName={userName}
        onBack={() => setStep('upload')} onDone={(r, d) => { setDocs(d); save(r); setStep('summary'); }} />}
      {step === 'summary' && imp && <SummaryStep cid={cid} imp={imp} docs={docs} onNext={() => setStep('offers')} onGaps={() => setStep('gaps')} />}
      {step === 'offers' && imp && <OffersStep imp={imp} setImp={save} onNext={() => setStep('review')} onBack={() => setStep('summary')} />}
      {step === 'review' && imp && <ReviewStep cid={cid} imp={imp} setImp={save} onNext={() => setStep('gaps')} onBack={() => setStep('offers')} />}
      {step === 'gaps' && imp && <GapsStep cid={cid} imp={imp} setImp={save} onNext={() => setStep('approve')} onBack={() => setStep('review')} />}
      {step === 'approve' && imp && <ApproveStep cid={cid} imp={imp} setImp={save} onBack={() => setStep('gaps')} onNew={() => { setImp(null); setItems([]); setDocs([]); setStep('upload'); }} onHistory={() => setStep('history')} />}
      {step === 'history' && <HistoryStep cid={cid} onOpen={openImport} onNew={() => { setImp(null); setItems([]); setStep('upload'); }} />}
    </div>
  );
}

function MethodStep({ cid, canEdit, hasProfile, onAI }: { cid: string; canEdit: boolean; hasProfile: boolean; onAI: () => void }) {
  const { t } = useT();
  return (
    <div className="space-y-4">
      <h2 className="text-base font-semibold">{t('bi.method.title')}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardBody className="flex h-full flex-col gap-3"><div className="flex items-center gap-2 font-semibold"><PenLine size={18} className="text-brand" />{t('bi.method.manual')}</div><p className="flex-1 text-sm text-muted">{t('bi.method.manualD')}</p><Link to={`/c/${cid}/business`}><Button variant="outline">{t('bi.method.manual')}</Button></Link></CardBody></Card>
        <Card className="border-brand/50"><CardBody className="flex h-full flex-col gap-3"><div className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-brand" />{hasProfile ? t('bi.method.more') : t('bi.method.ai')}</div><p className="flex-1 text-sm text-muted">{hasProfile ? t('bi.method.moreD') : t('bi.method.aiD')}</p><Button disabled={!canEdit} onClick={onAI}><Upload size={15} />{hasProfile ? t('bi.method.more') : t('bi.method.ai')}</Button></CardBody></Card>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted"><ShieldCheck size={14} />{t('bi.mode.untrusted')}</p>
    </div>
  );
}

function readWithProgress(file: File, onProgress: (p: number) => void): Promise<ArrayBuffer> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100)); r.onload = () => res(r.result as ArrayBuffer); r.onerror = () => rej(r.error); r.readAsArrayBuffer(file); });
}

export function UploadStep({ items, setItems, instructions, setInstructions, useRemote, setUseRemote, consent, setConsent, canEdit, onStart, startLabel }: {
  startLabel?: string;
  items: FileItem[]; setItems: React.Dispatch<React.SetStateAction<FileItem[]>>; instructions: string; setInstructions: (s: string) => void; useRemote: boolean; setUseRemote: (b: boolean) => void; consent: boolean; setConsent: (b: boolean) => void; canEdit: boolean; onStart: () => void;
}) {
  const { t, lang } = useT(); const [drag, setDrag] = useState(false); const input = useRef<HTMLInputElement>(null); const endpoint = aiEndpoint();
  const patch = (id: string, p: Partial<FileItem>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const load = async (id: string, file: File) => {
    try { const buf = await readWithProgress(file, (p) => patch(id, { progress: p })); patch(id, { status: 'read', progress: 100, buf }); } catch { patch(id, { status: 'error', error: 'unreadable' }); }
  };
  const add = async (files: FileList | File[]) => {
    const list = [...files]; let total = items.reduce((s, x) => s + x.file.size, 0); let count = items.length;
    for (const file of list) {
      const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; const ext = extOf(file.name);
      const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer()); const v = validateFile(file.name, file.size, head);
      const error: string | undefined = !v.ok ? v.reason : count >= LIMITS.maxFiles ? 'count' : total + file.size > LIMITS.maxTotalBytes ? 'total' : ext === 'doc' || ext === 'xls' ? 'legacy' : undefined;
      setItems((xs) => [...xs, { id, file, category: ext === 'xlsx' || ext === 'csv' ? 'priceList' : 'brief', status: error ? 'error' : 'reading', progress: 0, error }]);
      if (!error) { count++; total += file.size; void load(id, file); }
    }
  };
  const ready = items.filter((x) => x.status === 'read');
  const reading = items.some((x) => x.status === 'reading');
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Card><CardHeader title={t('bi.upload.title')} />
          <CardBody className="space-y-3">
            <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void add(e.dataTransfer.files); }} data-testid="dropzone"
              className={cn('flex flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center transition-colors', drag ? 'border-brand bg-primary-soft/30' : 'border-line')}>
              <Upload size={26} className="text-brand" /><p className="font-medium">{t('bi.upload.drop')}</p>
              <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => input.current?.click()}>{t('bi.upload.choose')}</Button>
              <input ref={input} data-testid="file-input" type="file" multiple accept={ACCEPT} className="sr-only" onChange={(e) => { if (e.target.files) void add(e.target.files); e.target.value = ''; }} />
              <p className="text-xs text-muted">{t('bi.upload.formats').replace('{n}', String(LIMITS.maxFiles)).replace('{mb}', String(LIMITS.maxFileBytes / 1048576))}</p>
            </div>
            {items.length === 0 ? <p className="text-center text-sm text-muted">{t('bi.upload.none')}</p> : (
              <ul className="divide-y divide-line rounded-card border border-line" data-testid="file-list">
                {items.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                    <FileTypeIcon ext={extOf(it.file.name)} />
                    <div className="min-w-0 flex-1"><div className="truncate font-medium" dir="auto">{it.file.name}</div>
                      <div className="text-xs text-muted">{kb(it.file.size)} · {it.status === 'reading' ? `${t('bi.upload.reading')} ${it.progress}%` : it.status === 'read' ? <span className="text-success">{t('bi.upload.read')}</span> : <span className="text-danger">{t('bi.upload.failed')}: {t(it.error === 'legacy' ? 'bi.err.legacy' : `bi.err.${it.error}`) || it.error}</span>}</div>
                      {it.status === 'reading' && <Progress value={it.progress} className="mt-1" />}</div>
                    <Select value={it.category} onChange={(e) => patch(it.id, { category: e.target.value as DocCategory })} className="w-44" aria-label={t('bi.upload.category')} disabled={it.status === 'error'}>
                      {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{CAT_LABEL[c][lang === 'ar' ? 1 : 0]}</option>)}</Select>
                    {it.status === 'error' && it.error === 'unreadable' && <Button variant="ghost" size="sm" onClick={() => { patch(it.id, { status: 'reading', progress: 0, error: undefined }); void load(it.id, it.file); }}><RotateCcw size={13} />{t('bi.upload.retry')}</Button>}
                    <Button variant="ghost" size="icon" aria-label={t('bi.upload.remove')} onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}><X size={15} /></Button>
                  </li>))}
              </ul>)}
          </CardBody></Card>
        <Card><CardBody className="space-y-2"><label className="text-sm font-medium" htmlFor="bi-ins">{t('bi.upload.instructions')}</label>
          <Textarea id="bi-ins" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={1000} placeholder={t('bi.upload.instructionsH')} /></CardBody></Card>
      </div>
      <div className="space-y-4">
        <Card className={endpoint ? 'border-warning/40' : 'border-info/40'}><CardHeader title={t('bi.mode.title')} />
          <CardBody className="space-y-3 text-sm">
            {endpoint ? (<>
              <p className="text-muted">{t('bi.mode.remoteD')}</p>
              <label className="flex items-start gap-2"><input type="checkbox" checked={useRemote} onChange={(e) => setUseRemote(e.target.checked)} className="mt-1" />{t('bi.mode.useRemote')}</label>
              {useRemote && <label className="flex items-start gap-2 rounded-btn border border-warning/40 p-2"><input type="checkbox" data-testid="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />{t('bi.mode.consent')}</label>}
            </>) : (<><Badge tone="info">{t('bi.mode.local')}</Badge><p className="flex gap-2 text-muted"><Info size={16} className="mt-0.5 shrink-0" />{t('bi.mode.localD')}</p></>)}
            <p className="flex gap-2 text-xs text-muted"><ShieldCheck size={14} className="mt-0.5 shrink-0" />{t('bi.mode.untrusted')}</p>
          </CardBody></Card>
        <Button className="w-full" size="lg" disabled={!canEdit || !ready.length || reading || (useRemote && !consent)} onClick={onStart} data-testid="start-analysis"><Sparkles size={16} />{startLabel ?? t('bi.upload.start')}</Button>
      </div>
    </div>
  );
}

export function ProcessingStep({ cid, items, instructions, remote, userName, onDone, onBack, onboarding }: { onboarding?: boolean; cid: string; items: FileItem[]; instructions: string; remote: boolean; userName?: string; onDone: (r: ImportRecord, d: ExtractedDoc[]) => void; onBack: () => void }) {
  const { t } = useT(); const started = useRef(false);
  const [done, setDone] = useState<Stage[]>([]); const [fileState, setFileState] = useState<Record<string, ExtractedDoc | 'working'>>({});
  const [failed, setFailed] = useState<string | null>(null); const [nothing, setNothing] = useState(false);
  useEffect(() => {
    if (started.current) return; started.current = true;
    (async () => {
      const ready = items.filter((x) => x.status === 'read' && x.buf);
      const docs: ExtractedDoc[] = [];
      for (let i = 0; i < ready.length; i++) {
        const it = ready[i]; const id = `d${i + 1}`; setFileState((s) => ({ ...s, [id]: 'working' }));
        const d = await extractDocument(it.buf!, { id, name: it.file.name, size: it.file.size, category: it.category }); docs.push(d); setFileState((s) => ({ ...s, [id]: d }));
      }
      setDone(['reading']);
      if (!docs.some((d) => d.status === 'ok' || d.status === 'partial')) { setNothing(true); return; }
      try {
        let results: AnalysisResult[] | undefined; let failedChunks = 0;
        if (remote) { const r = await analyzeRemote(docs, { clientId: cid, instructions }); results = r.results; failedChunks = r.failed; if (!r.results.length) throw new Error(t('bi.err.aiDown')); }
        const db = onboarding ? emptyDb() : useData.getState().db;
        const out = await runAnalysis(docs, db, cid, (s) => setDone((x) => (x.includes(s) ? x : [...x, s])), results, { onboarding });
        const warnings = [...out.warnings, ...(failedChunks ? ['failedChunks'] : [])];
        const rec: ImportRecord = {
          id: `imp_${Date.now().toString(36)}`, clientId: cid, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), status: 'analyzed', mode: 'fill', provider: out.provider,
          providerLabel: out.provider === 'remote' ? 'AI (server-side)' : 'Rule-based (demo, no AI)', instructions: instructions || undefined,
          files: docs.map((d) => ({ id: d.id, name: d.name, ext: d.ext, size: d.size, category: d.category, status: d.status, message: d.message, blocks: d.blocks.length, tables: d.tables.length })),
          entities: out.entities, proposals: out.proposals, warnings, gapAnswers: [], changeLog: [], userName, stats: undefined, unmapped: out.unmapped, alreadyKnown: out.alreadyKnown,
        };
        setTimeout(() => onDone(rec, docs), 350);
      } catch (e) { setFailed((e as Error).message); }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const firstPending = STAGES.find((s) => !done.includes(s));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader title={t('bi.proc.title')} sub={t('bi.proc.note')} />
        <CardBody>
          <ol className="space-y-2" data-testid="stages">
            {STAGES.map((s) => { const isDone = done.includes(s); const active = !isDone && s === firstPending && !nothing && !failed;
              return <li key={s} data-done={isDone} className={cn('flex items-center gap-2 text-sm', isDone ? 'text-success' : active ? 'font-semibold' : 'text-muted')}>{isDone ? <Check size={16} /> : active ? <Loader2 size={16} className="animate-spin" /> : <span className="h-4 w-4 rounded-full border border-line" />}{t(`bi.stage.${s}`)}</li>; })}
          </ol>
          {(nothing || failed) && <div className="mt-4 space-y-2"><p className="flex items-center gap-2 text-sm text-danger"><AlertTriangle size={16} />{nothing ? t('bi.proc.nothing') : failed}</p><Button variant="outline" onClick={onBack}>{t('bi.proc.back')}</Button></div>}
        </CardBody></Card>
      <Card><CardHeader title={t('bi.sum.files.h')} />
        <CardBody><ul className="space-y-2 text-sm">{items.filter((x) => x.status === 'read').map((it, i) => { const st = fileState[`d${i + 1}`]; return (
          <li key={it.id} className="flex items-start gap-2"><FileTypeIcon ext={extOf(it.file.name)} /><div className="min-w-0 flex-1"><div className="truncate" dir="auto">{it.file.name}</div>
            {!st ? <span className="text-xs text-muted">{t('bi.upload.queued')}</span> : st === 'working' ? <span className="text-xs text-muted">{t('bi.upload.reading')}</span> : <DocStatus d={st} />}</div></li>); })}</ul></CardBody></Card>
    </div>
  );
}

export function DocStatus({ d }: { d: { status: ExtractedDoc['status']; message?: string; blocks?: unknown[] | number; tables?: unknown[] | number } }) {
  const { t } = useT(); const n = (x: unknown) => (Array.isArray(x) ? x.length : (x as number) ?? 0);
  if (d.status === 'ok' || d.status === 'partial') return <span className="text-xs text-success">✓ {n(d.blocks)} {lang0(t)} · {n(d.tables)} {lang1(t)}{d.status === 'partial' ? ` · ${t('bi.err.partial')}` : ''}</span>;
  const m = d.status === 'scanned' ? t('bi.err.scanned') : d.status === 'unsupported' ? (d.message === 'legacy' ? t('bi.err.legacy') : t('bi.err.type')) : d.status === 'empty' ? t('bi.err.empty2') : t('bi.err.unreadable');
  return <span className="text-xs text-danger">✗ {m}</span>;
}
const lang0 = (t: (k: string) => string) => (t('bi.step.upload') === 'Upload' ? 'blocks' : 'عنصر نصي');
const lang1 = (t: (k: string) => string) => (t('bi.step.upload') === 'Upload' ? 'tables' : 'جدول');
