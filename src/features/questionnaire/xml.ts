/** Tiny XML tree parser (no DOM needed, so it runs in Node tests and in the browser). Enough for OOXML text extraction. */
export interface XNode { name: string; children: XNode[]; text: string; parent?: XNode }
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const dec = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m));
export function parseXml(src: string): XNode {
  const root: XNode = { name: '#root', children: [], text: '' }; let cur = root; const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)/g; let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[5] !== undefined) { cur.text += dec(m[5]); continue; } if (!m[2]) continue;
    if (m[1]) { if (cur.parent) cur = cur.parent; continue; }
    const n: XNode = { name: m[2], children: [], text: '', parent: cur }; cur.children.push(n); if (!m[4]) cur = n;
  }
  return root;
}
export const walk = (n: XNode, f: (x: XNode) => void) => { f(n); n.children.forEach((c) => walk(c, f)); };
export const findAll = (n: XNode, name: string): XNode[] => { const o: XNode[] = []; walk(n, (x) => { if (x.name === name) o.push(x); }); return o; };
/** Direct (non-nested-table) paragraph text of a node: `w:t` runs joined per `w:p`. */
export function paragraphsOf(n: XNode): string[] {
  const out: string[] = [];
  const visit = (x: XNode) => { if (x.name === 'w:tbl') return; if (x.name === 'w:p') { let t = ''; walk(x, (y) => { if (y.name === 'w:t') t += y.text; else if (y.name === 'w:tab') t += '\t'; else if (y.name === 'w:br') t += '\n'; }); out.push(t); return; } x.children.forEach(visit); };
  n.children.forEach(visit); return out;
}
