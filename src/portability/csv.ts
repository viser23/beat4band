/** CSV for Italian spreadsheet apps: `;` separator, decimal comma, UTF-8 with BOM, RFC 4180 quoting. */

export type Cell = string | number | null | undefined;

export const BOM = '\uFEFF';
export const SEPARATOR = ';';

/** Number with decimal comma and at most `decimals` decimals ("120,25"). */
export function csvNumber(n: number, decimals = 2): string {
  const k = 10 ** decimals;
  const r = Math.round(n * k) / k;
  return String(Object.is(r, -0) ? 0 : r).replace('.', ',');
}

function cell(value: Cell): string {
  if (value === null || value === undefined) return '';
  // Text starting like a formula is prefixed so spreadsheets do not evaluate it.
  const text = typeof value === 'number' ? csvNumber(value) : /^[=+@\t]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Serialises rows (first row = header). Lines end with CRLF, as Excel expects. */
export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return BOM + rows.map((r) => r.map(cell).join(SEPARATOR)).join('\r\n') + '\r\n';
}

/** "2026-12-20 21:30" in local time. */
export function csvDateTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Separator of a CSV file, guessed from its header line (`;` or `,`). */
export function detectSeparator(text: string): ';' | ',' {
  const header = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
  const count = (ch: string) => header.split(ch).length - 1;
  return count(';') >= count(',') && count(';') > 0 ? ';' : ',';
}

/**
 * Parses CSV text into rows of strings (RFC 4180: quoted fields may contain
 * separators, quotes "" and line breaks). Each row carries its starting line number.
 */
export function parseCsv(text: string, separator = detectSeparator(text)): { line: number; cells: string[] }[] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  const endRow = () => {
    cells.push(field);
    if (cells.length > 1 || cells[0].trim() !== '') rows.push({ line: rowLine, cells });
    cells = [];
    field = '';
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === '\n') line++;
        field += ch;
      }
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === separator) {
      cells.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      endRow();
      line++;
      rowLine = line;
    } else field += ch;
  }
  if (field !== '' || cells.length) endRow();
  return rows;
}
