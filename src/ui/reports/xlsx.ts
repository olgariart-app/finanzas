// Generador XLSX mínimo, sin dependencias salvo la compresión (fflate). Escribe un libro de
// Excel de verdad (Office Open XML) con:
// - estilos (fuentes, rellenos, bordes, formatos numéricos, alineación) deduplicados;
// - fórmulas con su resultado ya calculado (se ven bien aunque la app no recalcule);
// - celdas combinadas, anchos de columna, altos de fila, paneles inmovilizados, autofiltro y
//   barras de datos (formato condicional);
// - gráficos nativos de Excel (dona, columnas agrupadas y líneas) que leen de las celdas, así que
//   siguen siendo editables.
// Todo se genera en el dispositivo; no hay servicios externos.
import { strToU8, zipSync } from 'fflate';

export type Style = {
  bold?: boolean;
  italic?: boolean;
  size?: number;
  color?: string; // 'RRGGBB'
  font?: string;
  fill?: string; // 'RRGGBB'
  numFmt?: string;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'center' | 'bottom';
  wrap?: boolean;
  indent?: number;
  border?: 'bottom' | 'top' | 'topBottom' | 'all';
  borderColor?: string;
  borderStyle?: 'thin' | 'medium';
};

export type CellValue = string | number | boolean | null | undefined;
export type Cell = CellValue | { v?: CellValue; f?: string; s?: Style };

export type ChartSeries = { name: string; ref: string; values: number[]; color: string };
export type ChartSpec = {
  type: 'doughnut' | 'bar' | 'line';
  title: string;
  /** Esquina superior izquierda e inferior derecha (columna y fila, desde 0). */
  from: [number, number];
  to: [number, number];
  categories: { ref: string; values: string[] };
  series: ChartSeries[];
  /** Solo dona: color de cada porción. */
  pointColors?: string[];
  numFmt?: string;
};

type DataBar = { ref: string; color: string };

const colName = (c: number): string => {
  let s = '';
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
/** Referencia A1 de una celda (columna y fila desde 0). */
export const ref = (c: number, r: number) => `${colName(c)}${r + 1}`;
/** Referencia absoluta a un rango de otra hoja: 'Hoja'!$A$2:$A$7 */
export const absRange = (sheet: string, c1: number, r1: number, c2: number, r2: number) =>
  `'${sheet.replace(/'/g, "''")}'!$${colName(c1)}$${r1 + 1}:$${colName(c2)}$${r2 + 1}`;

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Caracteres de control no válidos en XML.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

export class Sheet {
  readonly rows = new Map<number, Map<number, Cell>>();
  readonly widths = new Map<number, number>();
  readonly heights = new Map<number, number>();
  readonly merges: string[] = [];
  readonly charts: ChartSpec[] = [];
  readonly dataBars: DataBar[] = [];
  freeze: { row: number; col: number } | null = null;
  autoFilter: string | null = null;
  tabColor: string | null = null;
  constructor(readonly name: string) {}

  set(c: number, r: number, cell: Cell) {
    if (!this.rows.has(r)) this.rows.set(r, new Map());
    this.rows.get(r)!.set(c, cell);
    return this;
  }
  /** Escribe varias celdas seguidas en una fila. */
  row(r: number, c0: number, cells: Cell[]) {
    cells.forEach((cell, i) => this.set(c0 + i, r, cell));
    return this;
  }
  merge(c1: number, r1: number, c2: number, r2: number) {
    this.merges.push(`${ref(c1, r1)}:${ref(c2, r2)}`);
    return this;
  }
  width(c: number, w: number) {
    this.widths.set(c, w);
    return this;
  }
  height(r: number, h: number) {
    this.heights.set(r, h);
    return this;
  }
}

class StyleTable {
  fonts: string[] = ['<font><sz val="11"/><color rgb="FF1C2426"/><name val="Calibri"/><family val="2"/></font>'];
  fills: string[] = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  borders: string[] = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  numFmts: string[] = [];
  xfs: string[] = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  private cache = new Map<string, number>();
  constructor(readonly baseFont: string) {
    this.fonts[0] = `<font><sz val="11"/><color rgb="FF1C2426"/><name val="${esc(baseFont)}"/><family val="2"/></font>`;
  }
  private idx(list: string[], xml: string) {
    const i = list.indexOf(xml);
    if (i >= 0) return i;
    list.push(xml);
    return list.length - 1;
  }
  get(s: Style | undefined): number {
    if (!s) return 0;
    const key = JSON.stringify(s);
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const font = this.idx(
      this.fonts,
      `<font>${s.bold ? '<b/>' : ''}${s.italic ? '<i/>' : ''}<sz val="${s.size ?? 11}"/><color rgb="FF${s.color ?? '1C2426'}"/><name val="${esc(s.font ?? this.baseFont)}"/><family val="2"/></font>`,
    );
    const fill = s.fill ? this.idx(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    let border = 0;
    if (s.border) {
      const st = s.borderStyle ?? 'thin';
      const side = (on: boolean) => (on ? ` style="${st}"><color rgb="FF${s.borderColor ?? 'DEE5E7'}"/></` : '/><');
      const b = s.border;
      const top = b === 'top' || b === 'topBottom' || b === 'all';
      const bottom = b === 'bottom' || b === 'topBottom' || b === 'all';
      const lr = b === 'all';
      const xml = `<border><left${side(lr)}left><right${side(lr)}right><top${side(top)}top><bottom${side(bottom)}bottom><diagonal/></border>`.replace(/\/><(left|right|top|bottom)>/g, '/>');
      border = this.idx(this.borders, xml);
    }
    let numFmtId = 0;
    if (s.numFmt) {
      const builtin: Record<string, number> = { '0': 1, '0.00': 2, '0%': 9, '0.00%': 10, '@': 49 };
      if (builtin[s.numFmt] !== undefined) numFmtId = builtin[s.numFmt];
      else {
        let i = this.numFmts.indexOf(s.numFmt);
        if (i < 0) {
          this.numFmts.push(s.numFmt);
          i = this.numFmts.length - 1;
        }
        numFmtId = 164 + i;
      }
    }
    const align = s.align || s.valign || s.wrap || s.indent ? `<alignment${s.align ? ` horizontal="${s.align}"` : ''}${s.valign ? ` vertical="${s.valign}"` : ' vertical="center"'}${s.wrap ? ' wrapText="1"' : ''}${s.indent ? ` indent="${s.indent}"` : ''}/>` : '';
    const xf = `<xf numFmtId="${numFmtId}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${numFmtId ? ' applyNumberFormat="1"' : ''}${font ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${align ? ' applyAlignment="1">' + align + '</xf>' : '/>'}`;
    this.xfs.push(xf);
    const id = this.xfs.length - 1;
    this.cache.set(key, id);
    return id;
  }
  xml() {
    const fmts = this.numFmts.length ? `<numFmts count="${this.numFmts.length}">${this.numFmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`).join('')}</numFmts>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fmts}<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

function sheetXml(sh: Sheet, styles: StyleTable, drawingRid: string | null): string {
  const rows = [...sh.rows.keys()].sort((a, b) => a - b);
  let maxC = 0;
  let maxR = 0;
  const body = rows
    .map((r) => {
      maxR = Math.max(maxR, r);
      const cells = sh.rows.get(r)!;
      const cols = [...cells.keys()].sort((a, b) => a - b);
      const ht = sh.heights.get(r);
      const xml = cols
        .map((c) => {
          maxC = Math.max(maxC, c);
          const cell = cells.get(c);
          const o = cell !== null && typeof cell === 'object' ? cell : { v: cell as CellValue };
          const s = styles.get(o.s);
          const sAttr = s ? ` s="${s}"` : '';
          const a = ref(c, r);
          const v = o.v;
          if (o.f) {
            const f = `<f>${esc(o.f.replace(/^=/, ''))}</f>`;
            if (typeof v === 'number') return `<c r="${a}"${sAttr}>${f}<v>${v}</v></c>`;
            if (typeof v === 'string') return `<c r="${a}"${sAttr} t="str">${f}<v>${esc(v)}</v></c>`;
            return `<c r="${a}"${sAttr}>${f}</c>`;
          }
          if (v === null || v === undefined || v === '') return `<c r="${a}"${sAttr}/>`;
          if (typeof v === 'number') return `<c r="${a}"${sAttr}><v>${Number.isFinite(v) ? v : 0}</v></c>`;
          if (typeof v === 'boolean') return `<c r="${a}"${sAttr} t="b"><v>${v ? 1 : 0}</v></c>`;
          return `<c r="${a}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
        })
        .join('');
      return `<row r="${r + 1}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${xml}</row>`;
    })
    .join('');
  const colsXml = sh.widths.size
    ? `<cols>${[...sh.widths.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([c, w]) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`)
        .join('')}</cols>`
    : '';
  const pane = sh.freeze
    ? `<pane${sh.freeze.col ? ` xSplit="${sh.freeze.col}"` : ''}${sh.freeze.row ? ` ySplit="${sh.freeze.row}"` : ''} topLeftCell="${ref(sh.freeze.col, sh.freeze.row)}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="${ref(sh.freeze.col, sh.freeze.row)}" sqref="${ref(sh.freeze.col, sh.freeze.row)}"/>`
    : '';
  const merges = sh.merges.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
  const bars = sh.dataBars
    .map((d, i) => `<conditionalFormatting sqref="${d.ref}"><cfRule type="dataBar" priority="${i + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF${d.color}"/></dataBar></cfRule></conditionalFormatting>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr>${sh.tabColor ? `<tabColor rgb="FF${sh.tabColor}"/>` : ''}<pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${ref(maxC, maxR)}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/>${colsXml}<sheetData>${body}</sheetData>${sh.autoFilter ? `<autoFilter ref="${sh.autoFilter}"/>` : ''}${merges}${bars}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>${drawingRid ? `<drawing r:id="${drawingRid}"/>` : ''}</worksheet>`;
}

const C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';

function strCache(values: string[]) {
  return `<c:strCache><c:ptCount val="${values.length}"/>${values.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('')}</c:strCache>`;
}
function numCache(values: number[], fmt: string) {
  return `<c:numCache><c:formatCode>${esc(fmt)}</c:formatCode><c:ptCount val="${values.length}"/>${values.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache>`;
}
const solid = (hex: string) => `<a:solidFill><a:srgbClr val="${hex}"/></a:solidFill>`;
const txPr = (size: number, color: string, bold = false) =>
  `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${size * 100}" b="${bold ? 1 : 0}">${solid(color)}<a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="es-ES"/></a:p></c:txPr>`;

function chartXml(ch: ChartSpec): string {
  const fmt = ch.numFmt ?? 'General';
  const cat = `<c:cat><c:strRef><c:f>${esc(ch.categories.ref)}</c:f>${strCache(ch.categories.values)}</c:strRef></c:cat>`;
  const ser = (s: ChartSeries, i: number, extra: string) =>
    `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(s.name)}</c:v></c:tx>${extra}${cat}<c:val><c:numRef><c:f>${esc(s.ref)}</c:f>${numCache(s.values, fmt)}</c:numRef></c:val>${ch.type === 'line' ? '<c:smooth val="0"/>' : ''}</c:ser>`;
  const axes = (catId: number, valId: number) =>
    `<c:catAx><c:axId val="${catId}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="6350">${solid('DEE5E7')}</a:ln></c:spPr>${txPr(9, '687478')}<c:crossAx val="${valId}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx><c:valAx><c:axId val="${valId}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="6350">${solid('E8EEEF')}</a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${esc(fmt)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txPr(9, '687478')}<c:crossAx val="${catId}"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
  let plot = '';
  if (ch.type === 'doughnut') {
    const s = ch.series[0];
    const pts = (ch.pointColors ?? []).map((col, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr>${solid(col)}<a:ln w="19050">${solid('FFFFFF')}</a:ln></c:spPr></c:dPt>`).join('');
    const labels = `<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${txPr(9, '1C2426', true)}<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="1"/></c:dLbls>`;
    plot = `<c:doughnutChart><c:varyColors val="1"/>${ser(s, 0, pts + labels)}<c:firstSliceAng val="0"/><c:holeSize val="58"/></c:doughnutChart>`;
  } else if (ch.type === 'bar') {
    const sers = ch.series.map((s, i) => ser(s, i, `<c:spPr>${solid(s.color)}</c:spPr><c:invertIfNegative val="0"/>`)).join('');
    plot = `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${sers}<c:gapWidth val="70"/><c:overlap val="-10"/><c:axId val="5001"/><c:axId val="5002"/></c:barChart>${axes(5001, 5002)}`;
  } else {
    const sers = ch.series
      .map((s, i) => ser(s, i, `<c:spPr><a:ln w="31750" cap="rnd">${solid(s.color)}<a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${solid(s.color)}<a:ln>${solid('FFFFFF')}</a:ln></c:spPr></c:marker>`))
      .join('');
    plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${sers}<c:marker val="1"/><c:axId val="6001"/><c:axId val="6002"/></c:lineChart>${axes(6001, 6002)}`;
  }
  const title = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1">${solid('1C2426')}</a:defRPr></a:pPr><a:r><a:rPr lang="es-ES" sz="1200" b="1">${solid('1C2426')}<a:latin typeface="Calibri"/></a:rPr><a:t>${esc(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
  const legend = `<c:legend><c:legendPos val="${ch.type === 'doughnut' ? 'r' : 'b'}"/><c:overlay val="0"/>${txPr(9, '1C2426')}</c:legend>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="${C}" xmlns:a="${A}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>${title}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr></c:plotArea>${legend}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr>${solid('FFFFFF')}<a:ln w="9525">${solid('DEE5E7')}</a:ln></c:spPr>${txPr(10, '1C2426')}</c:chartSpace>`;
}

function drawingXml(charts: ChartSpec[], firstRid: number): string {
  const anchors = charts
    .map(
      (ch, i) =>
        `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${ch.from[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${ch.from[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${ch.to[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${ch.to[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="${esc(ch.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${C}"><c:chart xmlns:c="${C}" r:id="rId${firstRid + i}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${A}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors}</xdr:wsDr>`;
}

export class Workbook {
  readonly sheets: Sheet[] = [];
  constructor(
    readonly title = 'Finanzas',
    readonly font = 'Calibri',
  ) {}
  addSheet(name: string) {
    // Excel: 31 caracteres como mucho y sin : \ / ? * [ ]
    const clean = name.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31);
    const s = new Sheet(clean);
    this.sheets.push(s);
    return s;
  }

  /** El libro como bytes .xlsx. */
  bytes(now = new Date()): Uint8Array {
    const styles = new StyleTable(this.font);
    const files: Record<string, Uint8Array> = {};
    const put = (path: string, xml: string) => (files[path] = strToU8(xml));
    const overrides: string[] = [];
    let chartN = 0;
    this.sheets.forEach((sh, i) => {
      const n = i + 1;
      let drawingRid: string | null = null;
      if (sh.charts.length) {
        drawingRid = 'rId1';
        put(`xl/worksheets/_rels/sheet${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>`);
        const rels: string[] = [];
        sh.charts.forEach((ch, k) => {
          chartN++;
          put(`xl/charts/chart${chartN}.xml`, chartXml(ch));
          overrides.push(`<Override PartName="/xl/charts/chart${chartN}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
          rels.push(`<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartN}.xml"/>`);
        });
        put(`xl/drawings/drawing${n}.xml`, drawingXml(sh.charts, 1));
        put(`xl/drawings/_rels/drawing${n}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
        overrides.push(`<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
      }
      put(`xl/worksheets/sheet${n}.xml`, sheetXml(sh, styles, drawingRid));
      overrides.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    });
    put('xl/styles.xml', styles.xml());
    const definedNames = this.sheets
      .map((sh, i) => (sh.autoFilter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(sh.name.replace(/'/g, "''"))}'!$${sh.autoFilter.replace(':', ':$').replace(/([A-Z]+)(\d+)/g, '$1$$$2')}</definedName>` : ''))
      .join('');
    put('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${this.sheets.map((sh, i) => `<sheet name="${esc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${definedNames ? `<definedNames>${definedNames}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
    put('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${this.sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    put('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);
    const iso = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
    put('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(this.title)}</dc:title><dc:creator>Finanzas</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>`);
    put('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Finanzas</Application></Properties>`);
    put('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${overrides.join('')}</Types>`);
    return zipSync(files, { level: 6 });
  }
}
