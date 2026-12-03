import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, History as HistoryIcon, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useClientId, useCurrentUser } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { ADAPTERS, ADAPTER_BY_ID } from '../fields';
import { CATALOG_ACCEPT, CATALOG_LIMITS, CatalogParseError, parseCatalogFile, type ParsedFile } from '../parse';
import { buildAll, detectFilePlatform, planSheets, type BuildAll } from '../pipeline';
import { buildIndex, detectCategories, errorsOf, matchProduct, type DetectedCat, type Source } from '../plan';
import { downloadTemplateCsv, downloadTemplateXlsx } from '../template';
import { downloadCsv, errorReport } from '../reports';
import { estimateSize, rollbackImportRecord, runImport, storageLeft, type Progress, type RunResult } from '../run';
import { catalogPricing } from '@/services/catalog';
import { MappingStep, ValidationStep, type Plan } from './MappingStep';
import { PreviewStep, type PreviewState } from './PreviewStep';
import { ImportHistory } from './ImportHistory';
import { Stat, kb, useBi } from './shared';
import { UPDATE_FIELDS } from '../plan';
import { cn } from '@/lib/utils';

const STEPS: [string, string][] = [['Upload', 'رفع الملف'], ['Column mapping', 'ربط الأعمدة'], ['Validation', 'الفحص'], ['Preview', 'المعاينة'], ['Import', 'الاستيراد'], ['Summary', 'الملخص']];

export default function CatalogImport() {
  const { bi, ar } = useBi(); const cid = useClientId()!; const nav = useNavigate(); const [sp] = useSearchParams(); const user = useCurrentUser();
  const [view, setView] = useState<'wizard' | 'history'>(sp.get('view') === 'history' ? 'history' : 'wizard');
  const [step, setStep] = useState(0); const [files, setFiles] = useState<ParsedFile[]>([]); const [busy, setBusy] = useState<string[]>([]); const [errs, setErrs] = useState<string[]>([]);
  const [platform, setPlatform] = useState('auto'); const [store, setStore] = useState(''); const [currency, setCurrency] = useState('EGP'); const [plans, setPlans] = useState<Plan[]>([]);
  const [built, setBuilt] = useState<BuildAll | null>(null); const [building, setBuilding] = useState(false);
  const [products, setProducts] = useState<BuildAll['products']>([]); const [catPlan, setCatPlan] = useState<DetectedCat[]>([]);
  const [pv, setPv] = useState<PreviewState>({ mode: 'skip', updateGroups: UPDATE_FIELDS.filter((g) => g.defaultOn).map((g) => g.id), reviewChoices: {} });
  const [prog, setProg] = useState<Progress | null>(null); const [result, setResult] = useState<RunResult | null>(null); const cancel = useRef(false); const [running, setRunning] = useState(false);
  const [confirmRb, setConfirmRb] = useState(false); const [over, setOver] = useState(false); const [rolled, setRolled] = useState<string>('');
  const db = useData((s) => s.db); const retryId = sp.get('retry');

  const detected = useMemo(() => { const all = files.map(detectFilePlatform).sort((a, b) => b.score - a.score)[0]; return all && all.score >= 0.5 ? all.id : 'custom'; }, [files]);
  const effPlatform = platform === 'auto' ? detected : platform;
  const source: Source = useMemo(() => ({ platform: effPlatform, store: store.trim() }), [effPlatform, store]);

  const addFiles = useCallback(async (list: FileList | File[]) => {
    const arr = Array.from(list); const e: string[] = [];
    for (const f of arr) {
      const ext = (f.name.split('.').pop() ?? '').toLowerCase();
      if (!['xlsx', 'xls', 'csv'].includes(ext)) { e.push(`${f.name}: ${bi('unsupported format — use .xlsx, .xls or .csv', 'صيغة غير مدعومة — استخدم .xlsx أو .xls أو .csv')}`); continue; }
      if (f.size > CATALOG_LIMITS.maxBytes) { e.push(`${f.name}: ${bi(`file is larger than ${kb(CATALOG_LIMITS.maxBytes)}`, `الملف أكبر من ${kb(CATALOG_LIMITS.maxBytes)}`)}`); continue; }
      setBusy((b) => [...b, f.name]);
      try { const pf = await parseCatalogFile(await f.arrayBuffer(), f.name); setFiles((x) => [...x.filter((y) => y.fileName !== pf.fileName), pf]); }
      catch (er) { const c = er instanceof CatalogParseError ? er.code : 'unreadable'; e.push(`${f.name}: ${({ empty: bi('the file has no data rows', 'الملف مفيهوش صفوف بيانات'), password: bi('the file is password-protected or encrypted', 'الملف محمي بكلمة سر أو مشفر'), tooManyRows: bi(`more than ${CATALOG_LIMITS.maxRows} rows — split the file`, `أكتر من ${CATALOG_LIMITS.maxRows} صف — قسّم الملف`), tooBig: bi('file too large', 'الملف كبير جدًا'), type: bi('unsupported format', 'صيغة غير مدعومة') } as Record<string, string>)[c] ?? bi('could not read the file — it may be corrupt', 'مقدرناش نقرا الملف — ممكن يكون تالف')}`); }
      setBusy((b) => b.filter((n) => n !== f.name));
    }
    setErrs(e);
  }, [bi]);

  // retry of a previous import: rebuild a virtual file from the saved failed rows
  useEffect(() => {
    if (!retryId) return; const rec = db.catalogImports.find((r) => r.id === retryId && r.clientId === cid); if (!rec) return;
    const sheets = (rec.retrySheets as { name: string; headers: string[]; mapping: string[]; rows: string[][]; rowNums: number[] }[] | undefined) ?? [];
    if (!sheets.length) return; setFiles([{ fileName: `${rec.fileName} (retry)`, size: 0, kind: 'csv', warnings: [], sheets: sheets.map((s) => ({ name: s.name, headers: s.headers, rows: s.rows, rowNums: s.rowNums })) }]);
    setPlatform((rec.platform as string) || 'custom'); setStore((rec.store as string) || ''); setPlans(sheets.map((s) => ({ file: `${rec.fileName}`, sheet: { name: s.name, headers: s.headers, rows: s.rows, rowNums: s.rowNums }, include: true, mapping: s.mapping, confidence: s.mapping.map((m) => (m ? 'exact' : 'none')) as Plan['confidence'] })));
    setStep(1); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryId]);

  const toMapping = () => {
    const multi = files.length > 1;
    setPlans(files.flatMap((f) => planSheets(f, effPlatform).map((p) => ({ ...p, file: f.fileName, sheet: { ...p.sheet, name: multi ? `${f.fileName} · ${p.sheet.name}` : p.sheet.name } }))));
    setStep(1);
  };
  const toValidation = () => { setStep(2); setBuilding(true); setBuilt(null); setTimeout(() => { const b = buildAll(plans, effPlatform, { defaultCurrency: currency }); b.products.forEach((p) => { const sh = plans[+p.key.slice(1).split('-')[0]]; if (sh) p.sheet = sh.sheet.name; }); setBuilt(b); setBuilding(false); }, 30); };
  const toPreview = () => { if (!built) return; setProducts(built.products); setCatPlan(detectCategories(built.products, db.offerCategories.filter((c) => c.clientId === cid))); setStep(3); };
  const totals = useMemo(() => ({ rows: built?.rows ?? 0, products: products.length, variants: products.reduce((n, p) => n + p.variants.length, 0) }), [built, products]);

  // only NEW products add to storage (existing ones are skipped or updated in place)
  const sizeInfo = useMemo(() => { if (step !== 3 && step !== 4) return null; const ix = buildIndex(db, cid, source); const fresh = products.filter((p) => p.include && !matchProduct(p, ix)); const est = estimateSize(fresh.map((d) => ({ draft: d, match: null }))); return { est, left: storageLeft(), n: fresh.length }; }, [step, products, db, cid, source]);
  const tooBig = !!sizeInfo && sizeInfo.est > sizeInfo.left;

  const start = async (limitTo?: number) => {
    let list = products; if (limitTo != null) { const ix = buildIndex(db, cid, source); let k = 0; list = products.map((p) => (p.include && !matchProduct(p, ix) && k++ >= limitTo ? { ...p, include: false } : p)); }
    cancel.current = false; setRunning(true); setStep(4); setProg({ done: 0, total: list.filter((p) => p.include).length, created: 0, updated: 0, skipped: 0, failed: 0 });
    const sheets = plans.filter((p) => p.include && p.mapping.includes('name')).map((p) => ({ name: p.sheet.name, headers: p.sheet.headers, mapping: p.mapping, rows: p.sheet.rows, rowNums: p.sheet.rowNums }));
    const r = await runImport({ clientId: cid, products: list, plan: catPlan, source, fileName: files.map((f) => f.fileName).join(', ') || (retryId ? 'retry' : ''), files: files.map((f) => f.fileName), mode: pv.mode, updateGroups: pv.updateGroups, reviewChoices: pv.reviewChoices, defaultCurrency: currency, totals, userName: user?.name as string | undefined, sheets }, setProg, () => cancel.current);
    setResult(r); setRunning(false); setStep(5);
  };
  const rec = result ? db.catalogImports.find((x) => x.id === result.importId) : undefined;
  const pricing = useMemo(() => catalogPricing(db.offers.filter((o) => o.clientId === cid), currency), [db.offers, cid, currency]);

  const next0 = files.length > 0 && busy.length === 0;
  return (
    <div>
      <PageHeader icon={<FileSpreadsheet size={20} />} title={bi('Import products from your online store', 'استيراد المنتجات من المتجر الإلكتروني')} sub={bi('Import a product export file (Excel or CSV). This is a file import, not a live store connection.', 'استورد ملف تصدير المنتجات (Excel أو CSV). ده استيراد ملفات مش ربط مباشر بالمتجر.')}
        actions={<div className="flex gap-2"><Button variant="ghost" size="sm" onClick={() => setView(view === 'history' ? 'wizard' : 'history')} data-testid="toggle-history"><HistoryIcon size={14} />{view === 'history' ? bi('Back to import', 'رجوع للاستيراد') : bi('Import history', 'سجل الاستيراد')}</Button><Button variant="outline" size="sm" onClick={() => nav(`/c/${cid}/catalog`)}>{bi('Open catalog', 'فتح الكتالوج')}</Button></div>} />
      {view === 'history' ? <ImportHistory cid={cid} /> : (<>
        <ol className="mb-5 flex flex-wrap gap-2" aria-label={bi('Steps', 'الخطوات')} data-testid="steps">{STEPS.map((s, i) => <li key={i} aria-current={i === step ? 'step' : undefined} className={cn('flex items-center gap-1.5 rounded-btn border px-2.5 py-1 text-xs', i === step ? 'border-brand bg-primary-soft/50 font-semibold' : i < step ? 'border-success/40 text-success' : 'border-line text-muted')}><span className="num">{i + 1}</span>{ar ? s[1] : s[0]}</li>)}</ol>

        {step === 0 && (
          <div className="space-y-4" data-testid="upload-step">
            <Card><CardHeader title={bi('Upload product files', 'رفع ملفات المنتجات')} sub={bi(`.xlsx, .xls or .csv (UTF-8, Arabic or English). Several files and sheets are supported. Up to ${kb(CATALOG_LIMITS.maxBytes)} and ${CATALOG_LIMITS.maxRows.toLocaleString('en')} rows per file; ${CATALOG_LIMITS.recommendedRows.toLocaleString('en')} products per import is the practical size.`, `.xlsx أو .xls أو .csv (UTF-8، عربي أو إنجليزي). بنقبل أكتر من ملف وأكتر من ورقة. لحد ${kb(CATALOG_LIMITS.maxBytes)} و${CATALOG_LIMITS.maxRows.toLocaleString('en')} صف للملف؛ والحجم العملي ${CATALOG_LIMITS.recommendedRows.toLocaleString('en')} منتج في الاستيراد الواحد.`)} />
              <CardBody className="space-y-4">
                <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles(e.dataTransfer.files); }}
                  className={cn('flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed p-8 text-center', over ? 'border-brand bg-primary-soft/30' : 'border-line')}>
                  <Upload size={26} className="text-brand" /><span className="text-sm font-medium">{bi('Drag files here or click to choose', 'اسحب الملفات هنا أو اضغط للاختيار')}</span>
                  <input data-testid="file-input" type="file" multiple accept={CATALOG_ACCEPT} className="sr-only" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />
                </label>
                {errs.length > 0 && <ul className="space-y-1 rounded-btn border border-danger/40 bg-danger/5 p-2 text-sm text-danger" role="alert" data-testid="upload-errors">{errs.map((x, i) => <li key={i} className="flex gap-2"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{x}</li>)}</ul>}
                {busy.length > 0 && <p className="text-sm text-muted" role="status">{bi('Reading', 'جاري قراءة')} {busy.join(', ')}…</p>}
                {files.length > 0 && <ul className="divide-y divide-line rounded-card border border-line" data-testid="file-list">{files.map((f) => (
                  <li key={f.fileName} className="flex flex-wrap items-center gap-2 p-2 text-sm"><FileSpreadsheet size={16} className="text-brand" /><b dir="auto">{f.fileName}</b><span className="text-xs text-muted">{kb(f.size)} · {f.sheets.length} {bi('sheet(s)', 'ورقة')} · {f.sheets.reduce((n, s) => n + s.rows.length, 0).toLocaleString('en')} {bi('rows', 'صف')}</span>
                    {f.warnings.includes('encoding') && <Badge tone="warning">{bi('Not UTF-8 — decoded as Windows-1256, check the Arabic text', 'مش UTF-8 — اتقرا كـ Windows-1256، راجع النص العربي')}</Badge>}
                    <button type="button" className="ms-auto text-muted hover:text-danger" aria-label={bi('Remove file', 'حذف الملف')} onClick={() => setFiles(files.filter((x) => x !== f))}><X size={14} /></button></li>))}</ul>}
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm"><span className="mb-1 block text-xs font-medium text-muted">{bi('Platform', 'المنصة')}</span>
                    <Select aria-label={bi('Platform', 'المنصة')} value={platform} onChange={(e) => setPlatform(e.target.value)} data-testid="platform-select"><option value="auto">{bi('Auto-detect', 'اكتشاف تلقائي')}</option>{ADAPTERS.map((a) => <option key={a.id} value={a.id}>{ar ? a.ar : a.label}{a.verified ? '' : ` (${bi('best effort', 'تقريبي')})`}</option>)}</Select>
                    {files.length > 0 && <span className="mt-1 block text-xs text-muted" data-testid="detected">{bi('Detected', 'المكتشف')}: <b>{ar ? ADAPTER_BY_ID[detected]?.ar : ADAPTER_BY_ID[detected]?.label}</b></span>}</label>
                  <label className="text-sm"><span className="mb-1 block text-xs font-medium text-muted">{bi('Store name / identifier (optional)', 'اسم/معرّف المتجر (اختياري)')}</span><Input aria-label="store" value={store} onChange={(e) => setStore(e.target.value)} placeholder="my-store" /><span className="mt-1 block text-xs text-muted">{bi('Used with the product ID to avoid duplicates across stores.', 'بيتستخدم مع رقم المنتج لمنع التكرار بين المتاجر.')}</span></label>
                  <label className="text-sm"><span className="mb-1 block text-xs font-medium text-muted">{bi('Default currency', 'العملة الافتراضية')}</span><Select aria-label="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>{['EGP', 'SAR', 'AED', 'USD', 'EUR', 'KWD', 'QAR'].map((c) => <option key={c}>{c}</option>)}</Select><span className="mt-1 block text-xs text-muted">{bi('Used only when the file has no currency column.', 'بتتستخدم بس لو الملف مفيهوش عمود عملة.')}</span></label>
                </div>
                {effPlatform !== 'custom' && !ADAPTER_BY_ID[effPlatform]?.verified && <p className="rounded-btn border border-warning/40 bg-warning/5 p-2 text-xs">{bi('This platform adapter is best-effort: it recognises common column names but was not verified against real exports. Please review the column mapping.', 'محول المنصة دي تقريبي: بيتعرف على أسماء الأعمدة الشائعة ولم يتم التحقق منه على ملفات حقيقية. راجع ربط الأعمدة.')}</p>}
              </CardBody></Card>
            <Card><CardHeader title={bi('Need a starting file?', 'محتاج ملف جاهز تبدأ منه؟')} sub={bi('The template has sample rows, instructions and Arabic/English column names. Only "Product Name" is required.', 'النموذج فيه صفوف مثال وتعليمات وأسماء أعمدة عربي/إنجليزي. المطلوب بس "اسم المنتج".')} />
              <CardBody className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => void downloadTemplateXlsx(ar)} data-testid="tpl-xlsx"><Download size={14} />{bi('Download template (Excel)', 'تحميل النموذج (Excel)')}</Button><Button variant="outline" size="sm" onClick={downloadTemplateCsv} data-testid="tpl-csv"><Download size={14} />{bi('Download template (CSV)', 'تحميل النموذج (CSV)')}</Button></CardBody></Card>
            <div className="flex justify-end"><Button disabled={!next0} onClick={toMapping} data-testid="to-mapping">{bi('Next: map columns', 'التالي: ربط الأعمدة')}</Button></div>
          </div>)}

        {step === 1 && <MappingStep cid={cid} plans={plans} setPlans={setPlans} platform={effPlatform} onBack={() => (retryId ? nav(`/c/${cid}/catalog/import?view=history`) : setStep(0))} onNext={toValidation} />}
        {step === 2 && <ValidationStep built={built} building={building} onBack={() => setStep(1)} onNext={toPreview} />}
        {step === 3 && <>
          {tooBig && sizeInfo && <Card className="mb-4 border-warning/50" data-testid="storage-warning"><CardBody className="space-y-2 text-sm"><p className="flex items-center gap-2 font-medium"><AlertTriangle size={15} className="text-warning" />{bi('This import is bigger than the browser storage left', 'الاستيراد ده أكبر من مساحة التخزين المتاحة في المتصفح')}</p><p className="text-muted">{bi('The demo stores data in the browser (about 5 MB). Import part of the catalog now, or split the file. Production storage (Supabase) removes this limit.', 'النسخة التجريبية بتخزن في المتصفح (حوالي 5 ميجا). استورد جزء من الكتالوج أو قسّم الملف. التخزين الفعلي (Supabase) بيشيل الحد ده.')}</p>
            <Button size="sm" variant="outline" onClick={() => void start(Math.max(0, Math.floor(sizeInfo.n * (sizeInfo.left / sizeInfo.est) * 0.9)))} data-testid="import-partial">{bi('Import what fits', 'استورد اللي بيتسع')} (~{Math.max(0, Math.floor(sizeInfo.n * (sizeInfo.left / sizeInfo.est) * 0.9))})</Button></CardBody></Card>}
          <PreviewStep cid={cid} products={products} setProducts={setProducts} plan={catPlan} setPlan={setCatPlan} source={source} st={pv} setSt={setPv} currency={currency} onBack={() => setStep(2)} onImport={() => { if (!tooBig) void start(); else toast.error(bi('Not enough browser storage — use "Import what fits"', 'مفيش مساحة تخزين كفاية — استخدم "استورد اللي بيتسع"')); }} /></>}

        {step === 4 && prog && (
          <Card data-testid="run-step"><CardHeader title={bi('Importing…', 'جاري الاستيراد…')} sub={bi('Saved in batches. You can cancel; what was already saved stays and can be rolled back.', 'بيتحفظ على دفعات. تقدر تلغي؛ اللي اتحفظ بيفضل وممكن تتراجع عنه.')} />
            <CardBody className="space-y-3"><div className="h-3 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuemin={0} aria-valuemax={prog.total} aria-valuenow={prog.done}><div className="h-full bg-brand transition-all" style={{ width: `${prog.total ? (prog.done / prog.total) * 100 : 100}%` }} /></div>
              <p className="num text-sm" data-testid="run-progress">{prog.done} / {prog.total} · {bi('new', 'جديد')} {prog.created} · {bi('updated', 'محدّث')} {prog.updated} · {bi('skipped', 'متخطى')} {prog.skipped} · {bi('failed', 'فشل')} {prog.failed}</p>
              <Button variant="outline" disabled={!running} onClick={() => { cancel.current = true; }} data-testid="cancel-import">{bi('Cancel import', 'إلغاء الاستيراد')}</Button></CardBody></Card>)}

        {step === 5 && result && rec && (
          <div className="space-y-4" data-testid="summary-step">
            <Card className={result.status === 'completed' ? 'border-success/40' : 'border-warning/50'}><CardHeader title={<span className="flex items-center gap-2"><CheckCircle2 size={18} className={result.status === 'completed' ? 'text-success' : 'text-warning'} />{result.status === 'completed' ? bi('Import finished', 'الاستيراد خلص') : result.status === 'cancelled' ? bi('Import cancelled — saved batches were kept', 'الاستيراد اتلغى — الدفعات المحفوظة فضلت') : bi('Import stopped with an error', 'الاستيراد وقف بخطأ')}</span>} />
              <CardBody className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4"><Stat label={bi('New products', 'منتجات جديدة')} value={(rec.counts as Record<string, number>).created} tone="success" testid="s-created" /><Stat label={bi('Updated', 'محدّثة')} value={(rec.counts as Record<string, number>).updated} tone="brand" testid="s-updated" /><Stat label={bi('Skipped', 'متخطاة')} value={(rec.counts as Record<string, number>).skipped} testid="s-skipped" /><Stat label={bi('Failed / rejected', 'فاشلة / مرفوضة')} value={(rec.counts as Record<string, number>).failed} tone={(rec.counts as Record<string, number>).failed ? 'danger' : undefined} testid="s-failed" /></div>
                {result.failed.some((f) => f.reason === 'storage') && <p className="rounded-btn border border-warning/50 bg-warning/5 p-2 text-sm" role="alert" data-testid="storage-failed">{bi('The browser ran out of storage. Batches saved before that are kept; the rest was not imported. Import the remaining products in a smaller file, or move to production storage.', 'مساحة التخزين في المتصفح خلصت. الدفعات اللي اتحفظت قبل كده فضلت، والباقي ماتستوردش. استورد الباقي في ملف أصغر أو انتقل للتخزين الفعلي.')}</p>}
                {result.createdCategories > 0 && <p className="text-sm text-muted">{bi('Categories created', 'تصنيفات اتعملت')}: <b className="num">{result.createdCategories}</b></p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => nav(`/c/${cid}/catalog`)} data-testid="open-catalog">{bi('Open the catalog', 'افتح الكتالوج')}</Button>
                  <Button size="sm" variant="outline" onClick={() => downloadCsv('product-import-report.csv', errorReport(products, ar))} data-testid="dl-report"><Download size={14} />{bi('Download error report', 'تحميل تقرير الأخطاء')}</Button>
                  {((rec.failed as unknown[]) ?? []).length > 0 && (rec.retrySheets as unknown[] | undefined)?.length ? <Link to={`/c/${cid}/catalog/import?retry=${result.importId}`}><Button size="sm" variant="outline" data-testid="retry-failed">{bi('Fix and retry failed rows', 'صحّح وأعد محاولة الصفوف الفاشلة')}</Button></Link> : null}
                  <Button size="sm" variant="outline" disabled={rec.status === 'rolledBack'} onClick={() => setConfirmRb(true)} data-testid="rollback">{bi('Roll back this import', 'التراجع عن الاستيراد ده')}</Button>
                </div>
                {rolled && <p className="text-sm text-success" role="status" data-testid="rolled-msg">{rolled}</p>}
              </CardBody></Card>
            <Card className="border-brand/40" data-testid="pricing-proposal"><CardHeader title={bi('Business Brief — proposed pricing update', 'ملخص النشاط — تحديث الأسعار المقترح')} sub={bi('Calculated from actual selling prices (parent price = cheapest variant, variants not double-counted). Nothing changes until you approve it in the Brief.', 'محسوب من أسعار البيع الفعلية (سعر المنتج = أرخص خيار، والخيارات مش بتتعد مرتين). مفيش حاجة بتتغير إلا بموافقتك في الملخص.')} />
              <CardBody className="space-y-3"><div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{([['Lowest', 'الأقل', pricing.min], ['Highest', 'الأعلى', pricing.max], ['Average', 'المتوسط', pricing.avg], ['Median', 'الوسيط', pricing.median]] as const).map(([e, a, v]) => <Stat key={e} label={bi(e, a)} value={v == null ? bi('N/A', 'غير محدد') : `${v.toLocaleString('en')} ${currency}`} />)}<Stat label={bi('Active products', 'منتجات نشطة')} value={pricing.activeProducts} /><Stat label={bi('Categories', 'تصنيفات')} value={pricing.categories} /></div>
                <Link to={`/c/${cid}/business`}><Button size="sm" variant="outline" data-testid="goto-brief">{bi('Review in Business Brief', 'راجع في ملخص النشاط')}</Button></Link></CardBody></Card>
          </div>)}
        <ConfirmDialog open={confirmRb} onOpenChange={setConfirmRb} title={bi('Roll back this import?', 'تتراجع عن الاستيراد ده؟')} body={bi('Products created by this import are removed unless they are already linked to strategies or were edited afterwards. Updated fields are restored only if unchanged since.', 'المنتجات اللي اتعملت بالاستيراد ده بتتشال إلا لو مربوطة باستراتيجيات أو اتعدلت بعد كده. الحقول المحدّثة بترجع بس لو متغيرتش.')} confirmLabel={bi('Roll back', 'تراجع')}
          onConfirm={() => { const r = result && rollbackImportRecord(result.importId); if (r) setRolled(bi(`Rolled back: ${r.removed} removed, ${r.restored} restored, ${r.kept} kept (linked or edited).`, `اتراجع: ${r.removed} اتشال، ${r.restored} اتسترجع، ${r.kept} فضل (مربوط أو معدّل).`)); }} />
      </>)}
    </div>
  );
}
void errorsOf;
