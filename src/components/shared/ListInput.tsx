import { useState } from 'react';
import { Textarea } from '@/components/ui/input';

/** One item per line; commits on blur so typing newlines isn't swallowed. */
export function ListInput({ value, onChange, id }: { value: string[]; onChange: (v: string[]) => void; id?: string }) {
  const [text, setText] = useState((value ?? []).join('\n'));
  return <Textarea id={id} rows={Math.min(8, Math.max(3, (value?.length ?? 0) + 1))} value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)); }} />;
}
