import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { Sparkles, Send, Square, Copy, Check, Plus, Search, Trash2, LogOut, Info, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { useUI } from '@/stores/uiStore';
import { getSupabase, supabaseConfigured } from '@/lib/supabase';
import { useAuth, signOut } from '@/features/auth/authStore';
import { Markdown } from './Markdown';
import { buildClientContext, type CtxSource } from './context';
import { streamChat, AIError } from './stream';

type Src = CtxSource & { excerpt?: string; similarity?: number };
type Mode = 'client' | 'kb' | 'kb_client';
interface Msg { id: string; role: 'user' | 'assistant'; content: string; sources: Src[]; status?: string; pending?: boolean }
interface Conv { id: string; title: string | null; updated_at: string; client_ref: string }

const PROMPTS = {
  ar: ['لخّصلي وضع العميل وإيه أهم 3 فرص تسويقية؟', 'إيه الفجوات في بيانات العميل اللي لازم نكملها قبل ما نحط استراتيجية؟', 'اقترح لي زوايا تسويقية للعرض الأساسي مع توضيح مين فرضية ومين معلومة مؤكدة', 'قارن بين العملاء المنافسين في جدول'],
  en: ['Summarise this client and the top 3 marketing opportunities.', 'Which data gaps should we fill before building a strategy?', 'Suggest marketing angles for the main offer — separate hypotheses from confirmed facts.', 'Compare the competitors in a table.'],
};
const ERRORS: Record<string, [string, string]> = {
  daily_limit_reached: ['You reached today\'s message limit. It resets tomorrow.', 'وصلت للحد اليومي للرسائل. بيتجدد بكرة.'],
  unauthorized: ['Your session expired. Please sign in again.', 'الجلسة انتهت. سجّل دخول تاني.'],
  provider_not_configured: ['The AI provider key is not configured on the server.', 'مفتاح مزوّد الذكاء الاصطناعي مش متضبط على السيرفر.'],
  timeout: ['The AI took too long. Try again.', 'الرد أخد وقت طويل. جرّب تاني.'],
  provider_error: ['The AI provider returned an error. Try again in a moment.', 'مزوّد الذكاء الاصطناعي رجّع خطأ. جرّب بعد شوية.'],
  network: ['Could not reach the server. Check your connection.', 'مقدرتش أوصل للسيرفر. اتأكد من الاتصال.'],
  message_too_long: ['Message is too long.', 'الرسالة طويلة جدًا.'],
};

function CopyBtn({ text, ar }: { text: string; ar: boolean }) {
  const [ok, setOk] = useState(false);
  return <button type="button" aria-label={ar ? 'نسخ' : 'Copy'} data-testid="copy-answer" className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted hover:bg-surface2" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { toast.error(ar ? 'مقدرتش أنسخ' : 'Copy failed'); } }}>{ok ? <Check size={12} /> : <Copy size={12} />}{ok ? (ar ? 'اتنسخ' : 'Copied') : (ar ? 'نسخ' : 'Copy')}</button>;
}

export default function AIPage() {
  const { t, lang } = useT(); const ar = lang === 'ar'; const params = useParams(); const loc = useLocation();
  const db = useData((s) => s.db); const year = useUI((s) => s.year); const month = useUI((s) => s.month);
  const { session, ready, init } = useAuth(); useEffect(() => { init(); }, [init]);
  const clients = db.clients.filter((c) => c.status !== 'archived');
  const [clientId, setClientId] = useState<string>(params.clientId ?? clients[0]?.id ?? '');
  const client = clients.find((c) => c.id === clientId);
  const ctx = useMemo(() => (clientId ? buildClientContext(db, clientId, lang, { year, month }) : { sources: [], text: '', counts: {} }), [db, clientId, lang, year, month]);
  const [convs, setConvs] = useState<Conv[]>([]); const [convId, setConvId] = useState<string | undefined>(); const [msgs, setMsgs] = useState<Msg[]>([]);
  const [mode, setMode] = useState<Mode>('kb_client'); const [q, setQ] = useState(''); const [search, setSearch] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const abort = useRef<AbortController | null>(null); const endRef = useRef<HTMLDivElement>(null);
  const sb = getSupabase();

  const loadConvs = useCallback(async () => {
    if (!sb || !clientId) return;
    const { data } = await sb.from('ai_conversations').select('id,title,updated_at,client_ref').eq('client_ref', clientId).order('updated_at', { ascending: false }).limit(100);
    setConvs((data as Conv[]) ?? []);
  }, [sb, clientId]);
  useEffect(() => { if (session) loadConvs(); }, [session, loadConvs]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs]);

  const open = async (id: string) => {
    if (!sb || busy) return; setConvId(id); setErr('');
    const { data } = await sb.from('ai_messages').select('id,role,content,sources,status').eq('conversation_id', id).order('created_at');
    setMsgs(((data as any[]) ?? []).map((m) => ({ ...m, sources: m.sources ?? [] })));
  };
  const fresh = () => { if (busy) return; setConvId(undefined); setMsgs([]); setErr(''); };
  const del = async (id: string) => { if (!sb) return; await sb.from('ai_conversations').delete().eq('id', id); if (id === convId) fresh(); loadConvs(); };
  const changeClient = (id: string) => { if (busy) return; setClientId(id); fresh(); setConvs([]); };

  const send = async (text: string) => {
    const message = text.trim(); if (!message || busy || !client) return;
    setQ(''); setErr(''); setBusy(true);
    const uid = 'u' + Date.now(), aid = 'a' + Date.now();
    setMsgs((m) => [...m, { id: uid, role: 'user', content: message, sources: [] }, { id: aid, role: 'assistant', content: '', sources: [], pending: true }]);
    const ac = new AbortController(); abort.current = ac; let acc = '';
    try {
      await streamChat({ conversationId: convId, clientId, clientName: String(client.name ?? ''), message, context: mode === 'kb' ? { sources: [], text: '' } : { sources: ctx.sources, text: ctx.text }, lang, sourceMode: mode }, {
        onMeta: (m) => { setConvId(m.conversationId); setMsgs((x) => x.map((r) => (r.id === aid ? { ...r, sources: m.sources } : r))); },
        onDelta: (d) => { acc += d; setMsgs((x) => x.map((r) => (r.id === aid ? { ...r, content: acc } : r))); },
        onDone: (d) => setMsgs((x) => x.map((r) => (r.id === aid ? { ...r, pending: false, status: d.status } : r))),
      }, ac.signal);
    } catch (e) {
      if ((e as Error).name === 'AbortError') setMsgs((x) => x.map((r) => (r.id === aid ? { ...r, pending: false, status: 'stopped' } : r)));
      else { const code = e instanceof AIError ? e.code : 'provider_error'; const m = ERRORS[code]; setErr(m ? (ar ? m[1] : m[0]) : (ar ? 'حصل خطأ غير متوقع.' : 'Unexpected error.') + ` (${code})`); setMsgs((x) => x.filter((r) => !(r.id === aid && !r.content))); }
    } finally { setBusy(false); abort.current = null; loadConvs(); }
  };

  if (!supabaseConfigured) return (
    <div className="space-y-4"><PageHeader icon={<Sparkles size={20} />} title={t('ai.title')} />
      <div role="alert" className="rounded-card border border-warning/40 bg-warning-soft p-4 text-sm text-warning-ink" data-testid="ai-not-configured">{ar ? 'الاتصال بـ Supabase مش متضبط في النسخة دي (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY). المساعد محتاج تسجيل دخول وEdge Function منشورة.' : 'Supabase is not configured in this build (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). The assistant needs sign-in and the deployed Edge Function.'}</div></div>
  );
  if (!ready) return <p className="py-10 text-center text-sm text-muted">…</p>;
  if (!session) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;

  const shown = convs.filter((c) => (c.title ?? '').toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="space-y-4" data-testid="ai-page">
      <PageHeader icon={<Sparkles size={20} />} title={t('ai.title')} sub={ar ? 'مستشار تسويق — بيقرأ بيانات العميل المختار بس.' : 'Marketing Consultant — reads the selected client only.'}
        actions={<><Badge tone="info">{ar ? 'مستشار التسويق' : 'Marketing Consultant'}</Badge><Button variant="ghost" size="sm" onClick={() => signOut()}><LogOut size={14} />{ar ? 'خروج' : 'Sign out'}</Button></>} />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Card><CardHeader title={ar ? 'سياق العميل' : 'Client context'} /><CardBody className="space-y-2 text-sm">
            <Select aria-label={t('c.client')} value={clientId} onChange={(e) => changeClient(e.target.value)} data-testid="ai-client">{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <p className="text-xs text-muted">{mode === 'kb' ? (ar ? 'وضع المكتبة فقط: مفيش بيانات عميل بتتبعت.' : 'Library-only: no client data is sent.') : ar ? `الفترة: ${year}-${String(month + 1).padStart(2, '0')} · ${ctx.sources.length} سجل هيتبعت كسياق` : `Period: ${year}-${String(month + 1).padStart(2, '0')} · ${ctx.sources.length} records sent as context`}</p>
            <label className="block pt-1 text-xs font-semibold" htmlFor="ai-mode">{ar ? 'مصدر الإجابة' : 'Answer sources'}</label>
            <Select id="ai-mode" value={mode} onChange={(e) => setMode(e.target.value as Mode)} data-testid="ai-mode" disabled={busy}><option value="kb_client">{ar ? 'المكتبة + بيانات العميل' : 'Library + client data'}</option><option value="kb">{ar ? 'المكتبة فقط' : 'Library only'}</option><option value="client">{ar ? 'بيانات العميل فقط' : 'Client data only'}</option></Select>
            {mode !== 'client' && <Link to="/knowledge" className="flex items-center gap-1 text-xs text-brand underline"><BookOpen size={12} />{ar ? 'إدارة المكتبة المعرفية' : 'Manage knowledge library'}</Link>}
            <p className="flex gap-1.5 rounded-btn bg-surface2 p-2 text-[11px] text-muted"><Info size={13} className="mt-0.5 shrink-0" />{ar ? 'بيانات الشغل لسه محفوظة محليًا في المتصفح، فالسياق بيتجمّع هنا وبيتبعت للسيرفر كبيانات غير موثوقة. مفيش بيانات عملاء تانيين بتتبعت.' : 'Workspace data is still stored locally in the browser, so context is assembled here and sent to the server as untrusted data. No other client\'s data is sent.'}</p>
          </CardBody></Card>
          <Card><CardHeader title={ar ? 'المحادثات' : 'Conversations'} action={<Button size="sm" variant="outline" onClick={fresh} data-testid="new-chat"><Plus size={13} />{ar ? 'جديدة' : 'New'}</Button>} /><CardBody className="space-y-2">
            <div className="relative"><Search size={13} className="pointer-events-none absolute start-2.5 top-3 text-muted" /><Input className="ps-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={ar ? 'بحث في المحادثات' : 'Search conversations'} aria-label="search" /></div>
            <ul className="max-h-72 space-y-1 overflow-y-auto" data-testid="conv-list">
              {shown.length === 0 && <li className="py-3 text-center text-xs text-muted">{ar ? 'مفيش محادثات لسه' : 'No conversations yet'}</li>}
              {shown.map((c) => <li key={c.id} className={cn('group flex items-center gap-1 rounded-btn px-2 py-1.5 text-sm hover:bg-primary-soft', c.id === convId && 'bg-primary-soft font-semibold')}>
                <button type="button" className="min-w-0 flex-1 truncate text-start" onClick={() => open(c.id)}>{c.title || '—'}</button>
                <button type="button" aria-label={ar ? 'حذف' : 'Delete'} className="text-muted opacity-0 hover:text-danger group-hover:opacity-100 focus:opacity-100" onClick={() => del(c.id)}><Trash2 size={13} /></button></li>)}
            </ul></CardBody></Card>
        </div>
        <Card className="flex min-h-[520px] flex-col"><CardBody className="flex-1 space-y-4 overflow-y-auto" aria-live="polite" data-testid="chat-log">
          {msgs.length === 0 && <div className="py-8 text-center"><p className="mb-4 text-sm text-muted">{ar ? 'اسأل عن العميل المختار، أو جرّب واحد من دول:' : 'Ask about the selected client, or try one of these:'}</p>
            <div className="mx-auto flex max-w-xl flex-col gap-2">{PROMPTS[lang].map((p) => <Button key={p} variant="outline" size="sm" className="h-auto justify-start whitespace-normal py-2 text-start" onClick={() => send(p)} disabled={busy}>{p}</Button>)}</div></div>}
          {msgs.map((m) => {
            const cited = m.role === "assistant" ? m.sources.filter((s) => m.content.includes(`[${s.id}]`)) : [];
            // each [K#] marker is expanded with the title/page from the server's own source record (the model never writes them)
            const shown = m.role === 'assistant' ? m.content.replace(/\[(K\d+)\]/g, (all, id: string) => { const s = m.sources.find((x) => x.id === id); return s ? `[${id} · ${s.label}]` : all; }) : m.content;
            return m.role === 'user'
              ? <div key={m.id} className="ms-auto max-w-[85%] whitespace-pre-wrap rounded-card bg-primary px-3.5 py-2 text-sm text-white" dir="auto">{m.content}</div>
              : <div key={m.id} className="max-w-[95%] rounded-card border border-line bg-surface px-3.5 py-2.5" data-testid="assistant-msg">
                {m.content ? <Markdown text={shown} /> : <span className="text-sm text-muted">{ar ? 'بيفكّر…' : 'Thinking…'}</span>}
                {m.status === 'stopped' && <p className="mt-1 text-[11px] text-warning-ink">{ar ? 'اتوقّف الرد قبل ما يخلص.' : 'Generation stopped before finishing.'}</p>}
                {!m.pending && m.content && <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
                  <CopyBtn text={m.content} ar={ar} />
                  <span className="text-[11px] text-muted">{cited.length ? (ar ? 'المصادر: ' : 'Sources: ') + cited.map((s) => `${s.id} ${s.label}`).join(' · ') : (mode === 'kb' ? (ar ? 'مفيش مصدر من المكتبة اتذكر' : 'No library source cited') : ar ? 'مفيش سجلات متذكّرة — رد من معرفة تسويقية عامة' : 'No records cited — general marketing knowledge')}</span>
                  {cited.filter((s) => s.kind === 'kb' && s.excerpt).map((s) => <details key={s.id} className="w-full rounded-btn bg-surface2 px-2 py-1 text-[11px]" data-testid="kb-source"><summary className="cursor-pointer font-semibold">{s.id} · {s.label}{s.similarity != null ? ` · ${s.similarity.toFixed(2)}` : ''}</summary><p className="mt-1 whitespace-pre-line text-muted" dir="auto">{s.excerpt}</p></details>)}</div>}
              </div>;
          })}
          {err && <p role="alert" className="rounded-btn border border-danger/40 bg-danger-soft p-2.5 text-sm text-danger-ink" data-testid="ai-error">{err}</p>}
          <div ref={endRef} /></CardBody>
          <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(q); }}>
            <Textarea className="min-h-[44px] flex-1 resize-none" rows={2} value={q} onChange={(e) => setQ(e.target.value)} dir="auto" placeholder={ar ? 'اكتب سؤالك عن العميل…' : 'Ask about the client…'} aria-label="message" data-testid="ai-input" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(q); } }} maxLength={8000} />
            {busy ? <Button type="button" variant="outline" onClick={() => abort.current?.abort()} data-testid="ai-stop"><Square size={14} />{ar ? 'إيقاف' : 'Stop'}</Button>
              : <Button type="submit" disabled={!q.trim() || !client} data-testid="ai-send"><Send size={15} className="rtl:-scale-x-1" />{ar ? 'إرسال' : 'Send'}</Button>}
          </form>
        </Card>
      </div>
    </div>
  );
}
