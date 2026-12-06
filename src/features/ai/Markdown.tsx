import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** Safe Markdown (no raw HTML), GFM tables, RTL-aware. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="ai-md text-sm leading-7" dir="auto">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand underline">{children}</a>,
        table: ({ children }) => <div className="my-2 overflow-x-auto rounded-btn border border-line"><table className="w-full text-start text-[13px]">{children}</table></div>,
        thead: ({ children }) => <thead className="bg-surface2">{children}</thead>,
        th: ({ children }) => <th className="border-b border-line px-2.5 py-1.5 text-start font-semibold">{children}</th>,
        td: ({ children }) => <td className="border-b border-line/60 px-2.5 py-1.5 align-top">{children}</td>,
        ul: ({ children }) => <ul className="my-1.5 list-disc space-y-0.5 ps-5">{children}</ul>,
        ol: ({ children }) => <ol className="my-1.5 list-decimal space-y-0.5 ps-5">{children}</ol>,
        h1: ({ children }) => <h3 className="mb-1 mt-3 text-base font-bold">{children}</h3>, h2: ({ children }) => <h3 className="mb-1 mt-3 text-base font-bold">{children}</h3>, h3: ({ children }) => <h4 className="mb-1 mt-2 font-bold">{children}</h4>,
        p: ({ children }) => <p className="my-1.5">{children}</p>,
        code: ({ children }) => <code className="rounded bg-surface2 px-1 py-0.5 text-[12px]" dir="ltr">{children}</code>,
        blockquote: ({ children }) => <blockquote className="my-2 border-s-4 border-accent ps-3 text-muted">{children}</blockquote>,
      }}>{text}</ReactMarkdown>
    </div>
  );
}
