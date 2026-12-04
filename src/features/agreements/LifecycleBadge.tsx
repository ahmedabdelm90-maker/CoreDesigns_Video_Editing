import { useMemo } from 'react';
import { Badge, type Tone } from '@/components/ui/badge';
import { Select } from '@/components/ui/input';
import { useData } from '@/stores/dataStore';
import { useT } from '@/hooks';
import { STAGES, deriveStage } from './lifecycle';
import type { ContractStatus } from '../contracts/types';
import { effectiveStatus } from '../contracts/status';
import type { Contract } from '../contracts/types';
import type { Rec } from '@/types';

/** Client lifecycle stage (derived from brief / services / agreement / contracts / activation). Separate from the marketing status. Pause / complete / archive / active are manual. */
export function useStage(clientId: string) {
  const db = useData((s) => s.db); const c = db.clients.find((x) => x.id === clientId);
  return useMemo(() => {
    const cs = (db.contracts.filter((x) => x.clientId === clientId) as unknown as Contract[]).map((x) => effectiveStatus(x) as ContractStatus);
    return deriveStage({ manual: (c?.lifecycle as never) ?? null, briefStarted: db.businessProfiles.some((b) => b.clientId === clientId), briefCompleted: db.businessProfiles.some((b) => b.clientId === clientId), servicesCount: db.clientServices.filter((s) => s.clientId === clientId).length, financialDefined: db.financialAgreements.some((f) => f.clientId === clientId), contractStatuses: cs, workspaceActivated: !!c?.onboardingId });
  }, [db, clientId, c]);
}
const TONE: Record<string, Tone> = { active: 'success', paused: 'warning', completed: 'info', archived: 'neutral' };
export function LifecycleBadge({ clientId, editable }: { clientId: string; editable?: boolean }) {
  const { lang } = useT(); const ar = lang === 'ar'; const stage = useStage(clientId); const update = useData((s) => s.update); const st = STAGES.find((x) => x.value === stage)!;
  return (
    <span className="inline-flex items-center gap-1.5" data-testid="lifecycle">
      <Badge tone={TONE[stage] ?? 'brand'}>{ar ? st.ar : st.en}</Badge>
      {editable && <Select aria-label={ar ? 'مرحلة العميل' : 'Client lifecycle'} className="h-7 w-36 text-xs" value="" onChange={(e) => { const v = e.target.value; if (v) update('clients', clientId, { lifecycle: v === 'auto' ? undefined : v } as Partial<Rec>); }}>
        <option value="">{ar ? 'تغيير…' : 'Change…'}</option><option value="auto">{ar ? 'تلقائي' : 'Automatic'}</option>{['active', 'paused', 'completed', 'archived'].map((v) => <option key={v} value={v}>{ar ? STAGES.find((x) => x.value === v)!.ar : STAGES.find((x) => x.value === v)!.en}</option>)}</Select>}
    </span>
  );
}
