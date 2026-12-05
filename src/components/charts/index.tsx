import { type ReactNode } from 'react';
import { ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { useT } from '@/hooks';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export const PALETTE = ['#451851', '#743F53', '#AE6B61', '#9365A1', '#C98F85', '#C9B08F', '#716971', '#3D8057'];

/** Axis props that mirror charts for RTL (reversed X axis, Y axis on the right). */
export function useAxis() {
  const { isRtl } = useT();
  return {
    x: { reversed: isRtl, tick: { fontSize: 12, fill: 'rgb(115,113,122)' }, tickLine: false, axisLine: { stroke: 'rgb(229,231,235)' } } as any,
    y: { orientation: (isRtl ? 'right' : 'left') as 'left' | 'right', tick: { fontSize: 12, fill: 'rgb(115,113,122)' }, tickLine: false, axisLine: false, width: 44 } as any,
    isRtl,
  };
}
export const ChartBox = ({ height = 240, children }: { height?: number; children: React.ReactElement }) => <div style={{ height }} dir="ltr"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;
export const GridLines = () => <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,150,160,.25)" vertical={false} />;
export const tipStyle = { contentStyle: { borderRadius: 8, border: '1px solid rgb(229,231,235)', fontSize: 12, direction: 'inherit' as const } };
export { XAxis, YAxis, Tooltip, Legend };

export function StatCard({ label, value, sub, onClick, tone, icon, feature }: { label: string; value: ReactNode; sub?: ReactNode; onClick?: () => void; tone?: 'danger' | 'success' | 'warning'; icon?: ReactNode; feature?: 'primary' | 'dark' }) {
  const Comp: any = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={cn('rounded-card border p-4 text-start shadow-card transition-colors', feature ? 'border-transparent text-white' : 'border-line bg-surface', feature === 'primary' && 'bg-gradient-signature', feature === 'dark' && 'bg-gradient-dark', onClick && (feature ? 'hover:opacity-95 focus-visible:ring-2' : 'hover:border-brand/50 hover:bg-surface2/50 focus-visible:ring-2'))}>
      <div className={cn('flex items-center justify-between text-xs', feature ? 'text-white/80' : 'text-muted')}><span>{label}</span>{icon}</div>
      <div className={cn('mt-1.5 text-2xl font-semibold num', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success', tone === 'warning' && 'text-warning')}>{value}</div>
      {sub && <div className={cn("mt-1 text-xs", feature ? "text-white/75" : "text-muted")}>{sub}</div>}
    </Comp>
  );
}
export const ChartCard = ({ title, sub, action, children, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <Card className={className}><CardHeader title={title} sub={sub} action={action} /><CardBody>{children}</CardBody></Card>
);
