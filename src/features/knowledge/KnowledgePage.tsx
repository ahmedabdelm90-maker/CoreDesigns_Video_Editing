import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { BookOpen, Upload, Trash2, Search, FileText, Loader2, AlertTriangle, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { useT } from '@/hooks';
import { cn } from '@/lib/utils';
import { getSupabase, supabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/features/auth/authStore';
import { ACCEPT, extractFile, kindOf, sha256Hex, toBatches } from './extract';
import { kbCall, listDocs, KbError, type KbDoc, type KbHitView } from './api';

const MAX_BYTES = 20 * 1024 * 1024;
const ERR: Record<string, [string, string]> = {
  duplicate: ['This file is already in your library.', 'الملف ده موجود بالفعل في المكتبة.'], doc_limit_reached: ['You reached the 50-file limit.', 'وصلت للحد الأقصى (50 ملف).'], file_too_large: ['File is larger than 20 MB.', 'الملف أكبر من 20 ميجا.'],
  no_text: ['No extractable text (scanned PDF/images are not supported — no OCR).', 'مفيش نص قابل للاستخراج (PDF ممسوح ضوئيًا/صور — مفيش OCR).'], unsupported_type: ['Unsupported file type.', 'نوع الملف مش مدعوم.'],
  daily_embedding_limit: ['Daily indexing limit reached. Try tomorrow.', 'وصلت لحد الفهرسة اليومي. جرّب بكرة.'], too_many_chunks: ['The file is too large to index.', 'الملف كبير جدًا على الفهرسة.'], unauthorized: ['Session expired — sign in again.', 'الجلسة انتهت — سجّل دخول تاني.'],
  network: ['Could not reach the server.', 'مقدرتش أوصل للسيرفر.'], provider_not_configured: ['Embedding provider key is not configured on the server.', 'مفتاح الـ embeddings مش متضبط على السيرفر.'],
};
interface Job { id: string; name: string; stage: string; done: number; total: number; error?: string }
const fmtSize = (n: number | null) => (n == null ? '—' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function KnowledgePage() {
  const { lang } = useT(); const ar = lang === 'ar'; const loc = useLocation();
  const { session, ready, init } = useAuth(); useEffect(() => { init(); }, [init]);
  const [docs, setDocs] = useState<KbDoc[]>([]); const [loading, setLoading] = useState(true); const [jobs, setJobs] = useState<Job[]>([]);
  const [kind, setKind] = useState<'book' | 'summary' | 'other'>('book'); const [drag, setDrag] = useState(false); const file = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(''); const [hits, setHits] = useState<KbHitView[] | null>(null); const [searching, setSearching] = useState(false);
  const msg = (code: string) => { const m = ERR[code]; return m ? (ar ? m[1] : m[0]) : (ar ? 'حصل خطأ غير متوقع' : 'Unexpected error') + ` (${code})`; };
  const reload = useCallback(async () => { try { setDocs(await listDocs()); } catch { toast.error(ar ? 'مقدرتش أحمّل الملفات' : 'Could not load files'); } finally { setLoading(false); } }, [ar]);
  useEffect(() => { if (session) reload(); }, [session, reload]);
  const patch = (id: string, p: Partial<Job>) => setJobs((j) => j.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const ingest = async (f: File) => {
    const id = Math.random().toString(36).slice(2); setJobs((j) => [...j, { id, name: f.name, stage: ar ? 'قراءة الملف' : 'Reading file', done: 0, total: 1 }]);
    let docId: string | null = null;
    try {
      if (!kindOf(f.name)) throw new KbError('unsupported_type'); if (f.size > MAX_BYTES) throw new KbError('file_too_large');
      const buf = await f.arrayBuffer(); const hash = await sha256Hex(buf);
      patch(id, { stage: ar ? 'استخراج النص' : 'Extracting text' });
      let ex; try { ex = await extractFile(f); } catch (e) { throw new KbError((e as Error).message === 'no_text' ? 'no_text' : 'extract_failed'); }
      const batches = toBatches(ex.parts);
      const s = await kbCall<{ documentId: string; storagePath: string }>({ action: 'start', title: f.name.replace(/\.[^.]+$/, ''), kind, fileName: f.name, mime: f.type, sizeBytes: f.size, contentHash: hash, language: ex.language, pageCount: ex.pageCount });
      docId = s.documentId;
      const up = await getSupabase()!.storage.from('kb-files').upload(s.storagePath, f, { contentType: f.type || 'application/octet-stream', upsert: false });
      if (up.error) throw new KbError('upload_failed');
      for (let i = 0; i < batches.length; i++) { patch(id, { stage: ar ? 'فهرسة' : 'Indexing', done: i, total: batches.length }); await kbCall({ action: 'append', documentId: docId, batchIndex: i, parts: batches[i] }); }
      await kbCall({ action: 'finish', documentId: docId, pageCount: ex.pageCount });
      patch(id, { stage: ar ? 'تم' : 'Done', done: batches.length, total: batches.length }); toast.success(ar ? `اتضاف: ${f.name}` : `Added: ${f.name}`);
      setTimeout(() => setJobs((j) => j.filter((x) => x.id !== id)), 2500);
    } catch (e) {
      const code = e instanceof KbError ? e.code : 'unexpected'; patch(id, { error: msg(code), stage: ar ? 'فشل' : 'Failed' });
      if (docId) await kbCall({ action: 'abort', documentId: docId }).catch(() => undefined);
    } finally { reload(); }
  };
  const onFiles = async (list: FileList | null) => { if (!list) return; for (const f of Array.from(list)) await ingest(f); if (file.current) file.current.value = ''; };
  const del = async (d: KbDoc) => { if (!window.confirm(ar ? `تمسح "${d.title}" وكل فقراته؟` : `Delete "${d.title}" and all its passages?`)) return; try { await kbCall({ action: 'delete', documentId: d.id }); toast.success(ar ? 'اتمسح' : 'Deleted'); } catch (e) { toast.error(msg(e instanceof KbError ? e.code : 'unexpected')); } reload(); };
  const search = async () => { if (!q.trim()) return; setSearching(true); setHits(null); try { const r = await kbCall<{ hits: KbHitView[] }>({ action: 'search', query: q, lang }); setHits(r.hits); } catch (e) { toast.error(msg(e instanceof KbError ? e.code : 'unexpected')); } finally { setSearching(false); } };

  if (!supabaseConfigured) return <div className="space-y-4"><PageHeader icon={<BookOpen size={20} />} title={ar ? 'المكتبة المعرفية' : 'Knowledge library'} /><div role="alert" className="rounded-card border border-warning/40 bg-warning-soft p-4 text-sm text-warning-ink">{ar ? 'Supabase مش متضبط في النسخة دي.' : 'Supabase is not configured in this build.'}</div></div>;
  if (!ready) return <p className="py-10 text-center text-sm text-muted">…</p>;
  if (!session) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  const readyCount = docs.filter((d) => d.status === 'ready').length;
  return (
    <div className="space-y-4" data-testid="kb-page">
      <PageHeader icon={<BookOpen size={20} />} title={ar ? 'المكتبة المعرفية' : 'Knowledge library'} sub={ar ? 'كتب وملخصات المساعد بيرجعلها ويستشهد بيها. خاصة بحسابك بس.' : 'Books and summaries the assistant retrieves and cites. Private to your account.'} actions={<Badge tone="info"><Lock size={11} className="me-1 inline" />{ar ? 'خاصة' : 'Private'}</Badge>} />
      <Card><CardHeader title={ar ? 'رفع ملفات' : 'Upload files'} /><CardBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-muted">{ar ? 'النوع:' : 'Type:'}</span>
          <Select className="w-auto" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="kind"><option value="book">{ar ? 'كتاب' : 'Book'}</option><option value="summary">{ar ? 'ملخص (فيديو/كتاب)' : 'Summary'}</option><option value="other">{ar ? 'أخرى' : 'Other'}</option></Select></div>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles(e.dataTransfer.files); }}
          className={cn('flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center transition-colors duration-fast', drag ? 'border-brand bg-primary-soft' : 'border-line bg-surface2')} onClick={() => file.current?.click()} data-testid="kb-drop">
          <Upload size={22} className="text-brand" /><p className="text-sm font-semibold">{ar ? 'اسحب الملفات هنا أو اضغط للاختيار' : 'Drop files here or click to choose'}</p>
          <p className="text-xs text-muted">{ar ? 'PDF · DOCX · TXT · Markdown — لحد 20 ميجا للملف و50 ملف. الـ PDF الممسوح ضوئيًا (صور) غير مدعوم.' : 'PDF · DOCX · TXT · Markdown — up to 20 MB per file, 50 files. Scanned (image-only) PDFs are not supported.'}</p>
          <input ref={file} type="file" multiple accept={ACCEPT} className="hidden" data-testid="kb-file" onChange={(e) => onFiles(e.target.files)} /></div>
        <p className="text-[11px] text-muted">{ar ? 'نص الملفات بيتبعت لـ OpenAI لعمل الفهرسة، وفقرات منها بتتبعت مع أسئلتك. ارفع بس اللي ليك حق استخدامه.' : 'File text is sent to OpenAI for indexing, and relevant passages are sent with your questions. Only upload material you have the right to use.'}</p>
        {jobs.map((j) => <div key={j.id} className="rounded-btn border border-line p-2.5 text-sm" data-testid="kb-job"><div className="flex items-center justify-between gap-2"><span className="truncate">{j.name}</span><span className={cn('shrink-0 text-xs', j.error ? 'text-danger' : 'text-muted')}>{j.error ? <><AlertTriangle size={12} className="me-1 inline" />{j.error}</> : <>{j.stage}{j.total > 1 && j.stage !== (ar ? 'تم' : 'Done') ? ` ${j.done}/${j.total}` : ''}</>}</span></div>
          {!j.error && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((j.done / Math.max(1, j.total)) * 100)}%` }} /></div>}</div>)}
      </CardBody></Card>
      <Card><CardHeader title={ar ? `ملفاتي (${docs.length}/50)` : `My files (${docs.length}/50)`} /><CardBody>
        {loading ? <p className="py-4 text-center text-sm text-muted">…</p> : docs.length === 0 ? <p className="py-6 text-center text-sm text-muted" data-testid="kb-empty">{ar ? 'المكتبة فاضية.' : 'The library is empty.'}</p> :
          <ul className="divide-y divide-line" data-testid="kb-list">{docs.map((d) => <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
            <FileText size={16} className="shrink-0 text-brand" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{d.title}</p>
              <p className="text-xs text-muted">{d.kind === 'book' ? (ar ? 'كتاب' : 'Book') : d.kind === 'summary' ? (ar ? 'ملخص' : 'Summary') : (ar ? 'أخرى' : 'Other')} · {fmtSize(d.size_bytes)}{d.page_count ? ` · ${d.page_count} ${ar ? 'صفحة' : 'pages'}` : ''} · {d.chunk_count} {ar ? 'فقرة' : 'passages'}</p></div>
            {d.status === 'ready' ? <Badge tone="success">{ar ? 'جاهز' : 'Ready'}</Badge> : d.status === 'processing' ? <Badge tone="warning"><Loader2 size={11} className="me-1 inline animate-spin" />{ar ? 'بيتفهرس' : 'Indexing'}</Badge> : <span title={d.error ?? ''}><Badge tone="danger">{ar ? 'فشل' : 'Failed'}</Badge></span>}
            <Button variant="ghost" size="icon" aria-label={ar ? 'حذف' : 'Delete'} onClick={() => del(d)} data-testid="kb-delete"><Trash2 size={15} /></Button></li>)}</ul>}
      </CardBody></Card>
      <Card><CardHeader title={ar ? 'جرّب البحث في المكتبة' : 'Try searching the library'} sub={ar ? 'بيعرض أقرب الفقرات ودرجة التشابه — مفيد تتأكد إن الفهرسة سليمة.' : 'Shows the closest passages with similarity — to check indexing quality.'} /><CardBody className="space-y-3">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); search(); }}><Input value={q} onChange={(e) => setQ(e.target.value)} dir="auto" placeholder={ar ? 'اكتب سؤال أو موضوع…' : 'Type a question or topic…'} aria-label="kb-query" data-testid="kb-query" /><Button type="submit" disabled={searching || !q.trim() || readyCount === 0} data-testid="kb-search">{searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}{ar ? 'بحث' : 'Search'}</Button></form>
        {hits && (hits.length === 0 ? <p className="text-sm text-muted">{ar ? 'مفيش نتائج.' : 'No results.'}</p> : <ol className="space-y-2" data-testid="kb-hits">{hits.map((h) => <li key={h.id} className="rounded-btn border border-line p-2.5 text-sm"><div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-semibold">{h.title}{h.locator ? ` — ${h.locator}` : ''}</span><Badge tone="info">{h.similarity.toFixed(3)}</Badge></div><p className="line-clamp-4 whitespace-pre-line text-muted" dir="auto">{h.content}</p></li>)}</ol>)}
      </CardBody></Card>
    </div>
  );
}
