import { Fragment } from 'react';
import type { Block, DocModel, Inline } from './model';
import { cn } from '@/lib/utils';

const runs = (rs: Inline[]) => rs.map((r, i) => <span key={i} className={cn(r.b && 'font-bold', r.i && 'italic', r.u && 'underline')}>{r.t}</span>);
function BlockView({ b, lang }: { b: Block; lang: 'ar' | 'en' }) {
  const ar = lang === 'ar';
  switch (b.k) {
    case 'title': return <div className="my-4 text-center"><h1 className="text-2xl font-bold text-[#451851]">{runs(b.runs)}</h1>{b.sub && <p className="mt-1 text-xs text-neutral-500">{b.sub}</p>}</div>;
    case 'h': return b.level === 1 ? <h2 className="mb-1.5 mt-5 border-b border-neutral-300 pb-1 text-[15px] font-bold text-[#451851]">{runs(b.runs)}</h2> : <h3 className="mb-1 mt-3 text-[13px] font-bold">{runs(b.runs)}</h3>;
    case 'p': return <p className={cn('my-1 text-[12px] leading-6', b.align === 'center' && 'text-center', b.muted && 'text-neutral-500', b.small && 'text-[10.5px]')}>{runs(b.runs)}</p>;
    case 'li': return <p className="my-0.5 flex gap-2 text-[12px] leading-6"><span className="shrink-0">{b.ordered ? `${b.n}.` : '•'}</span><span>{runs(b.runs)}</span></p>;
    case 'spacer': return <div style={{ height: b.h * 1.5 }} />;
    case 'pagebreak': return <div className="my-6 border-t-2 border-dashed border-neutral-300 text-center text-[10px] text-neutral-400">— {ar ? 'صفحة جديدة' : 'page break'} —</div>;
    case 'table': return (
      <table className="my-2 w-full table-fixed border-collapse text-[11.5px]"><tbody>{b.rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => { const Tag = b.header && ri === 0 ? 'th' : 'td'; return <Tag key={ci} style={b.widths ? { width: `${(b.widths[ci] / b.widths.reduce((a, x) => a + x, 0)) * 100}%` } : undefined} className={cn('border border-neutral-300 px-2 py-1 align-top text-start', Tag === 'th' && 'bg-[#f1ecf3] font-bold')}>{c.map((x, i) => <BlockView key={i} b={x} lang={lang} />)}</Tag>; })}</tr>)}</tbody></table>);
    case 'sig': return <div className="mt-6 grid grid-cols-2 gap-6">{b.parties.map((p, i) => <div key={i} className="text-[12px]"><p className="font-bold">{p.title}</p>{p.name && <p>{p.name}</p>}{p.role && <p className="text-neutral-500">{p.role}</p>}<div className="mt-10 border-t border-black pt-1 text-[10px] text-neutral-500">{ar ? 'التوقيع' : 'Signature'}</div><div className="mt-6 border-t border-black pt-1 text-[10px] text-neutral-500">{ar ? 'التاريخ' : 'Date'}</div></div>)}</div>;
    case 'question': return (
      <div className="my-2 break-inside-avoid rounded border border-neutral-300 p-2 text-[12px]" data-qid={b.id}>
        <p className="font-bold">{b.num} {b.text}{b.required && ' *'}</p>{b.help && <p className="text-[10.5px] text-neutral-500">{b.help}</p>}{b.example && <p className="text-[10.5px] text-neutral-500">{ar ? 'مثال: ' : 'Example: '}{b.example}</p>}
        <div className="mt-1.5">{b.options?.length ? b.options.map((o) => <p key={o.value}>☐ {o.label}</p>) : b.type === 'yesNo' ? <p>☐ {ar ? 'نعم' : 'Yes'} &nbsp; ☐ {ar ? 'لا' : 'No'}</p> : b.columns?.length ? <table className="w-full border-collapse text-[11px]"><tbody><tr>{b.columns.map((c) => <th key={c.key} className="border border-neutral-300 bg-[#f1ecf3] px-1">{c.label}</th>)}</tr><tr>{b.columns.map((c) => <td key={c.key} className="h-5 border border-neutral-300" />)}</tr></tbody></table> : <div className={cn('rounded border border-dashed border-neutral-300', b.type === 'longText' ? 'h-14' : 'h-6')} />}</div>
      </div>);
  }
}
/** Same DocModel the DOCX / PDF are built from — so the preview is the document, not a lookalike. */
export function DocPreview({ doc, className }: { doc: DocModel; className?: string }) {
  return (
    <div dir={doc.lang === 'ar' ? 'rtl' : 'ltr'} className={cn('mx-auto w-full max-w-[794px] rounded border border-neutral-300 bg-white p-8 text-neutral-900 shadow-sm', className)} style={{ fontFamily: doc.lang === 'ar' ? "'IBM Plex Sans Arabic', 'Noto Sans Arabic', system-ui, sans-serif" : 'inherit' }} data-testid="doc-preview">
      {(doc.header?.text || doc.header?.logo) && <div className="mb-3 flex items-center justify-between gap-3 border-b border-neutral-300 pb-2 text-[11px] font-bold text-[#451851]">{doc.header.logo ? <img src={doc.header.logo} alt="" className="h-9 max-w-[140px] object-contain" /> : <span />}<span>{doc.header.text}{doc.header.sub && <span className="ms-2 font-normal text-neutral-500">{doc.header.sub}</span>}</span></div>}
      {doc.blocks.map((b, i) => <Fragment key={i}><BlockView b={b} lang={doc.lang} /></Fragment>)}
      {(doc.footer?.text || doc.footer?.pageNumbers) && <div className="mt-6 flex justify-between border-t border-neutral-300 pt-1 text-[10px] text-neutral-500"><span>{doc.footer.text}</span><span>{doc.lang === 'ar' ? 'صفحة 1 من …' : 'Page 1 of …'}</span></div>}
    </div>
  );
}
