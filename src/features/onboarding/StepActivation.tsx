import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Minus, Pencil, Rocket, Circle } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { cn } from '@/lib/utils';
import { REQ_LABEL, MODULES, recommendModules, unmetReqs, type ReqKey, type ModuleKey } from '../agreements/lifecycle';
import { useQTemplates } from '../agreements/store';
import { activateOnboarding } from './activate';
import { STEPS, STEP_LABEL, reqState, stepStates, type StepState } from './model';
import { useEffectiveTemplate } from './StepBrief';
import { MODULE_LABEL } from './modules';
import type { StepProps } from './stepProps';

const ALL_REQS: ReqKey[] = ['clientInfo', 'businessInfo', 'services', 'brief', 'scope', 'financial', 'contractDrafted', 'contractApproved', 'contractSigned'];
export function StateIcon({ s }: { s: StepState }) { return s === 'complete' ? <Check size={13} className="text-success" /> : s === 'partial' ? <Circle size={11} className="fill-warning text-warning" /> : s === 'skipped' ? <Minus size={13} className="text-muted" /> : <Circle size={11} className="text-muted" />; }
export default function StepActivation({ data, setData, lang, onboardingId, goStep, flush }: StepProps & { goStep: (i: number) => void; flush: () => void }) {
  const ar = lang === 'ar'; const nav = useNavigate(); const db = useData((s) => s.db); const applyDb = useData((s) => s.applyDb); const all = useQTemplates(); const uid = useUI((s) => s.currentUserId); const [busy, setBusy] = useState(false);
  const tpl = useEffectiveTemplate(data.brief, all); const states = useMemo(() => stepStates(data, tpl), [data, tpl]); const rs = reqState(data, tpl);
  const req = data.activation.requirements; const unmet = unmetReqs(req, rs); const recommended = useMemo(() => recommendModules(data.services.map((s) => s.categoryId)), [data.services]);
  const mods = data.activation.modulesTouched ? data.activation.modules : recommended; const setMods = (m: ModuleKey[]) => setData((d) => ({ ...d, activation: { ...d.activation, modules: m, modulesTouched: true } }));
  const toggleReq = (k: ReqKey) => setData((d) => ({ ...d, activation: { ...d.activation, requirements: d.activation.requirements.includes(k) ? d.activation.requirements.filter((x) => x !== k) : [...d.activation.requirements, k] } }));
  const activate = () => {
    if (unmet.length) return; setBusy(true);
    try { flush(); const onb = useData.getState().db.onboardings.find((o) => o.id === onboardingId); if (!onb) throw new Error('no draft'); const rec = { ...(onb as unknown as object), data: { ...data, activation: { ...data.activation, modules: mods, modulesTouched: true } } } as never; const r = activateOnboarding(useData.getState().db, rec, tpl, uid ?? 'user'); applyDb(r.db); toast.success(ar ? 'تم إنشاء العميل وتفعيل مساحة العمل' : 'Client created and workspace activated'); nav(`/c/${r.clientId}/overview`); }
    catch { toast.error(ar ? 'تعذر تفعيل مساحة العمل' : 'Could not activate the workspace'); setBusy(false); }
  };
  void db;
  return (
    <div className="space-y-4" data-testid="step-activation">
      <Card><CardHeader title={ar ? 'المراجعة النهائية' : 'Final review'} sub={ar ? 'راجع كل خطوة. تقدر ترجع تعدّل أي خطوة مكتملة.' : 'Review every step. You can go back and edit any completed step.'} /><CardBody className="space-y-1">
        {STEPS.slice(0, 7).map((k, i) => <div key={k} className="flex items-center gap-2 rounded-btn px-2 py-1.5 text-sm hover:bg-surface2" data-testid={`review-${k}`}><StateIcon s={states[k]} /><span className="flex-1">{STEP_LABEL[k][lang]}</span><span className="text-xs text-muted">{states[k] === 'complete' ? (ar ? 'مكتمل' : 'Complete') : states[k] === 'partial' ? (ar ? 'جزئي' : 'Partial') : states[k] === 'skipped' ? (ar ? 'متخطى (اختياري)' : 'Skipped (optional)') : (ar ? 'فاضي' : 'Empty')}</span><Button variant="ghost" size="sm" onClick={() => goStep(i)}><Pencil size={12} />{ar ? 'تعديل' : 'Edit'}</Button></div>)}
      </CardBody></Card>
      <Card><CardHeader title={ar ? 'شروط تفعيل مساحة العمل' : 'Activation requirements'} sub={ar ? 'اختار إيه اللي لازم يكون جاهز قبل التفعيل. العقد الموقّع مش مطلوب افتراضيًا.' : 'Choose what must be ready before activation. A signed contract is not required by default.'} /><CardBody className="space-y-1.5">
        {ALL_REQS.map((k) => { const on = req.includes(k); const ok = rs[k]; return <label key={k} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={on} onChange={() => toggleReq(k)} data-testid={`req-${k}`} /><span className="flex-1">{REQ_LABEL[k][lang]}</span>{on && <Badge tone={ok ? 'success' : 'danger'}>{ok ? (ar ? 'متحقق' : 'Met') : (ar ? 'غير متحقق' : 'Not met')}</Badge>}</label>; })}
        {(req.includes('contractApproved') || req.includes('contractSigned')) && <p className="text-xs text-muted">{ar ? 'اعتماد العقد وتوقيعه بيحصلوا من قسم العقود بعد إنشاء العميل — فاختيار الشرط ده هيمنع التفعيل دلوقتي.' : 'Contract approval and signing happen in the Contracts section after the client exists — selecting these blocks activation now.'}</p>}
      </CardBody></Card>
      <Card><CardHeader title={ar ? 'الأقسام الموصى بتفعيلها' : 'Recommended workspace modules'} sub={ar ? 'مقترحة حسب الخدمات المختارة. تقدر تفعّل أقسام إضافية بعدين.' : 'Suggested from the selected services. You can enable more modules later.'} /><CardBody><div className="flex flex-wrap gap-1.5" data-testid="module-list">{MODULES.map((m) => { const on = mods.includes(m); const core = m === 'business' || m === 'contracts'; return <button key={m} type="button" disabled={core} aria-pressed={on} onClick={() => setMods(on ? mods.filter((x) => x !== m) : [...mods, m])} className={cn('rounded-btn border px-2.5 py-1 text-[13px]', on ? 'border-brand bg-primary-soft/50 text-brand' : 'border-line text-muted hover:text-ink', core && 'opacity-80')}>{MODULE_LABEL[m][lang]}{recommended.includes(m) && !core ? ' ★' : ''}</button>; })}</div></CardBody></Card>
      <div className="flex flex-wrap items-center gap-3"><Button size="lg" disabled={unmet.length > 0 || busy} onClick={activate} data-testid="activate">{<Rocket size={16} />}{ar ? 'إنشاء العميل وتفعيل مساحة العمل' : 'Create client & activate workspace'}</Button>
        {unmet.length > 0 && <p className="text-xs text-danger" role="alert" data-testid="unmet">{ar ? 'شروط ناقصة: ' : 'Unmet: '}{unmet.map((k) => REQ_LABEL[k][lang]).join(ar ? '، ' : ', ')}</p>}</div>
    </div>
  );
}
