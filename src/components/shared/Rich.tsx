import { Fragment } from 'react';

/** Lightweight rich text: **bold**, "- " bullets, blank-line paragraphs. (No HTML injection: plain React nodes only.) */
export function Rich({ text }: { text: string }) {
  const lines = (text ?? '').split('\n');
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>));
  const out: React.ReactNode[] = []; let bullets: string[] = [];
  const flush = () => { if (bullets.length) { out.push(<ul key={out.length} className="list-disc space-y-1 ps-5">{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>); bullets = []; } };
  for (const l of lines) { if (/^\s*-\s+/.test(l)) bullets.push(l.replace(/^\s*-\s+/, '')); else { flush(); if (l.trim()) out.push(<p key={out.length}>{inline(l)}</p>); } }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed">{out}</div>;
}
