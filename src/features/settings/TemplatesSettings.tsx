import { Trash2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useData } from '@/stores/dataStore';
import { useT } from '@/hooks';
import type { CollectionName, Rec } from '@/types';

/** Saved templates (created from the questionnaire builder, scope step and contract editor). Deleting a template never touches clients or contracts made from it. */
export default function TemplatesSettings() {
  const { lang } = useT(); const ar = lang === 'ar'; const db = useData((s) => s.db); const remove = useData((s) => s.remove);
  const groups: { col: CollectionName; title: string; hint: string }[] = [
    { col: 'questionnaireTemplates', title: ar ? 'قوالب الاستبيان' : 'Questionnaire templates', hint: ar ? 'بتتحفظ من محرر الاستبيان.' : 'Saved from the questionnaire builder.' },
    { col: 'scopeTemplates', title: ar ? 'قوالب نطاق العمل' : 'Scope templates', hint: ar ? 'بتتحفظ من خطوة نطاق العمل.' : 'Saved from the Scope of Work step.' },
    { col: 'contractTemplates', title: ar ? 'قوالب العقود' : 'Contract templates', hint: ar ? 'بتتحفظ من محرر العقد.' : 'Saved from the contract editor.' },
  ];
  return (
    <div className="space-y-3" data-testid="templates-settings">
      {groups.map((g) => { const rows = db[g.col] as Rec[]; return (
        <Card key={g.col}><CardHeader title={g.title} sub={g.hint} /><CardBody className="space-y-1">
          {!rows.length && <p className="text-sm text-muted">{ar ? 'مفيش قوالب محفوظة لسه.' : 'No saved templates yet.'}</p>}
          {rows.map((r) => <div key={r.id} className="flex items-center gap-2 rounded-btn px-2 py-1.5 hover:bg-surface2"><span className="min-w-0 flex-1 truncate text-sm" dir="auto">{String(r.name ?? r.id)}</span><Button size="icon" variant="ghost" aria-label={ar ? 'حذف' : 'Delete'} onClick={() => remove(g.col, r.id)}><Trash2 size={14} /></Button></div>)}
        </CardBody></Card>); })}
    </div>
  );
}
