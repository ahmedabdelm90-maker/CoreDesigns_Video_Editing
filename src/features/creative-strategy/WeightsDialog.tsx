import { useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useT } from '@/hooks';
import { useData } from '@/stores/dataStore';
import { OPTIONS } from '@/lib/options';
import { DEFAULT_WEIGHTS, SCORE_KEYS, type Weights } from '@/services/scoring';
import type { Rec } from '@/types';

export function WeightsDialog({ client, onClose }: { client: Rec; onClose: () => void }) {
  const { t, L } = useT(); const update = useData((s) => s.update);
  const [w, setW] = useState<Weights>({ ...DEFAULT_WEIGHTS, ...(client.scoreWeights ?? {}) });
  const total = SCORE_KEYS.reduce((a, k) => a + w[k], 0);
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t('cr.weights')} description={t('cr.formula')}
      footer={<><Button variant="outline" onClick={() => setW({ ...DEFAULT_WEIGHTS })}>{L({ en: 'Reset', ar: 'إعادة ضبط' })}</Button><Button disabled={total === 0} onClick={() => { update('clients', client.id, { scoreWeights: w }); toast.success(t('c.saved')); onClose(); }}>{t('c.save')}</Button></>}>
      <div className="space-y-3">{SCORE_KEYS.map((k) => (
        <div key={k} className="flex items-center gap-3"><label className="flex-1 text-sm" htmlFor={`w-${k}`}>{L(OPTIONS.scoreKey.find((o) => o.value === k)!.label)}</label>
          <input id={`w-${k}`} type="range" min={0} max={50} value={w[k]} onChange={(e) => setW({ ...w, [k]: +e.target.value })} className="w-32 accent-[#451851]" />
          <span className="w-10 text-end text-sm num">{w[k]}</span><span className="w-12 text-end text-xs text-muted num">{total ? Math.round((w[k] / total) * 100) : 0}%</span></div>))}
        <p className="border-t border-line pt-2 text-xs text-muted">Σ weights = <b className="num">{total}</b> — {L({ en: 'weights are normalized, they do not need to sum to 100.', ar: 'الأوزان بتتطبّع تلقائيًا، مش لازم مجموعها 100.' })}</p></div>
    </Modal>
  );
}
