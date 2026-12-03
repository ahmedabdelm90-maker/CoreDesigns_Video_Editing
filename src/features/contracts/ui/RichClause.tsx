import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import { Bold, Italic, Underline as UIcon, List, ListOrdered, Heading2, Table as TableIcon, Rows3, Columns3, Trash2, AlignCenter, AlignLeft, AlignRight, Undo2, Redo2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PMNode } from '../../documents/model';
import { PLACEHOLDER_KEYS } from '../generate';

/** Rich-text editor for one clause (TipTap / ProseMirror — maintained). Stores ProseMirror JSON; `{{placeholders}}` stay literal text until render. */
export function RichClause({ value, onChange, lang, readOnly, clauseId }: { value: PMNode; onChange: (n: PMNode) => void; lang: 'ar' | 'en'; readOnly?: boolean; clauseId: string }) {
  const ar = lang === 'ar';
  const editor = useEditor({
    extensions: [StarterKit, TextAlign.configure({ types: ['heading', 'paragraph'] }), Table.configure({ resizable: false }), TableRow, TableHeader, TableCell],
    content: value as never, editable: !readOnly, immediatelyRender: true,
    editorProps: { attributes: { dir: ar ? 'rtl' : 'ltr', class: 'rich-clause min-h-[140px] rounded-b-btn border border-line bg-surface px-3 py-2 text-sm leading-7 focus:outline-none focus:ring-2 focus:ring-brand/20', 'data-testid': 'rich-editor', 'aria-label': ar ? 'نص البند' : 'Clause text' } },
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as PMNode),
  }, [clauseId, ar]);
  useEffect(() => { editor?.setEditable(!readOnly); }, [editor, readOnly]);
  if (!editor) return null;
  const B = ({ on, active, label, children, disabled }: { on: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) => <button type="button" aria-label={label} title={label} disabled={disabled || readOnly} onMouseDown={(e) => e.preventDefault()} onClick={on} className={cn('grid h-7 w-7 place-items-center rounded text-muted hover:bg-surface2 hover:text-ink disabled:opacity-40', active && 'bg-primary-soft/60 text-brand')}>{children}</button>;
  const inTable = editor.isActive('table');
  return (
    <div>
      <div className="flex flex-wrap items-center gap-0.5 rounded-t-btn border border-b-0 border-line bg-surface2 px-1.5 py-1" role="toolbar" aria-label={ar ? 'أدوات التنسيق' : 'Formatting'}>
        <B label={ar ? 'غامق' : 'Bold'} active={editor.isActive('bold')} on={() => editor.chain().focus().toggleBold().run()}><Bold size={14} /></B>
        <B label={ar ? 'مائل' : 'Italic'} active={editor.isActive('italic')} on={() => editor.chain().focus().toggleItalic().run()}><Italic size={14} /></B>
        <B label={ar ? 'تحته خط' : 'Underline'} active={editor.isActive('underline')} on={() => editor.chain().focus().toggleUnderline().run()}><UIcon size={14} /></B>
        <B label={ar ? 'عنوان فرعي' : 'Heading'} active={editor.isActive('heading')} on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={14} /></B>
        <B label={ar ? 'قائمة نقطية' : 'Bullet list'} active={editor.isActive('bulletList')} on={() => editor.chain().focus().toggleBulletList().run()}><List size={14} /></B>
        <B label={ar ? 'قائمة مرقمة' : 'Numbered list'} active={editor.isActive('orderedList')} on={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={14} /></B>
        <B label={ar ? 'محاذاة لليمين' : 'Align right'} on={() => editor.chain().focus().setTextAlign('right').run()}><AlignRight size={14} /></B>
        <B label={ar ? 'توسيط' : 'Center'} on={() => editor.chain().focus().setTextAlign('center').run()}><AlignCenter size={14} /></B>
        <B label={ar ? 'محاذاة لليسار' : 'Align left'} on={() => editor.chain().focus().setTextAlign('left').run()}><AlignLeft size={14} /></B>
        <span className="mx-1 h-4 w-px bg-line" />
        <B label={ar ? 'إدراج جدول' : 'Insert table'} on={() => editor.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()}><TableIcon size={14} /></B>
        <B label={ar ? 'إضافة صف' : 'Add row'} disabled={!inTable} on={() => editor.chain().focus().addRowAfter().run()}><Rows3 size={14} /></B>
        <B label={ar ? 'إضافة عمود' : 'Add column'} disabled={!inTable} on={() => editor.chain().focus().addColumnAfter().run()}><Columns3 size={14} /></B>
        <B label={ar ? 'حذف الجدول' : 'Delete table'} disabled={!inTable} on={() => editor.chain().focus().deleteTable().run()}><Trash2 size={14} /></B>
        <span className="mx-1 h-4 w-px bg-line" />
        <B label={ar ? 'تراجع' : 'Undo'} on={() => editor.chain().focus().undo().run()}><Undo2 size={14} /></B><B label={ar ? 'إعادة' : 'Redo'} on={() => editor.chain().focus().redo().run()}><Redo2 size={14} /></B>
        <select aria-label={ar ? 'إدراج متغير' : 'Insert placeholder'} data-testid="placeholder-select" disabled={readOnly} className="ms-auto h-7 rounded border border-line bg-surface px-1 text-xs" value="" onChange={(e) => { if (e.target.value) editor.chain().focus().insertContent(`{{${e.target.value}}}`).run(); }}><option value="">{ar ? 'إدراج متغير…' : 'Insert placeholder…'}</option>{PLACEHOLDER_KEYS.map((k) => <option key={k} value={k}>{`{{${k}}}`}</option>)}</select>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
