// ============================================================
// utils/dashboard.ts
// Funciones puras de negocio — sin estado, sin efectos.
// Extraídas de Index.tsx para mantener el componente limpio.
// ============================================================

// ─── Tipos ───────────────────────────────────────────────────
export type TrendType = 'up' | 'down' | 'neutral';

export interface ParsedRow {
  id: number | string;
  nombre: string;
  rol?: string;
  seniority?: string;
  coe?: string;
  periodo?: string;
  tipoAsignacion?: string;
  ingresos: number | null;
  costo: number | null;
  tarifa?: number | null;
  margen?: number | null;
  horasAsignadas?: number | null;
  horasReconocidas?: number | null;
  tipoNoReconocimiento?: string;
  motivoAjuste?: string;
  observacion?: string;
  [key: string]: unknown;
}

// ─── Formato de moneda ────────────────────────────────────────
export const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
  }).format(value || 0);

export const formatCompactCurrency = (value: number): string => {
  if (!value) return '$0';
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)} M`;
  if (value >= 1_000)     return `$${(value / 1_000).toFixed(1)} K`;
  return formatCurrency(value);
};

// ─── Helpers de texto ─────────────────────────────────────────
export const getInitials = (name: string): string => {
  if (!name) return 'NA';
  return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
};

export const getBaseRole = (rolStr: unknown): string => {
  if (!rolStr) return 'Sin Rol';
  let clean = String(rolStr).replace(
    /\b(jr\.?|junior|ssr\.?|semi[\s-]?senior|sr\.?|senior|mid|middle)\b/gi,
    ''
  );
  clean = clean.replace(/[-()]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean || 'Sin Rol';
};

// ─── Reglas de negocio ────────────────────────────────────────
export const calcularCostoNoReconocido = (row: ParsedRow): number => {
  const tipo = (row.tipoNoReconocimiento ?? '').toString().trim().toLowerCase();
  const horasReconocidas = row.horasReconocidas === null ? 0 : Number(row.horasReconocidas) || 0;
  const isNovedadValida =
    tipo && tipo !== '0' && tipo !== 'n/a' && tipo !== 'na' && tipo !== 'no' && tipo !== '-';

  if (isNovedadValida && horasReconocidas <= 0) return Number(row.tarifa) || 0;
  return 0;
};

export const tieneMotivoAjuste = (val: unknown): boolean => {
  if (!val) return false;
  const str = String(val).trim().toLowerCase();
  return str !== '' && str !== 'n/a' && str !== 'na' && str !== '-' && str !== '0';
};

export const esPersonaValidaParaHeadcount = (d: ParsedRow): boolean => {
  const hAsig = Number(d.horasAsignadas) || 0;
  const hRec  = Number(d.horasReconocidas) || 0;
  const ing   = Number(d.ingresos) || 0;
  return !(hAsig === 0 && hRec === 0 && ing === 0);
};

export const isProyectado = (row: ParsedRow): boolean => {
  const str = `${row.nombre ?? ''} ${row.rol ?? ''} ${row.tipoAsignacion ?? ''}`.toLowerCase();
  return str.includes('proyectado') || str.includes('tbd');
};

export const isValidForMargin = (row: ParsedRow): boolean => {
  if (isProyectado(row)) return false;
  if (Number(row.ingresos) <= 0) return false;
  return true;
};

export const isFacturable = (row: ParsedRow): boolean =>
  !!(row.tipoAsignacion?.toString().toUpperCase().includes('FACTURABLE'));

export const calculateGMDirecto = (data: ParsedRow[]): number => {
  let totalIngresos = 0;
  let totalCosto    = 0;
  data.forEach(d => {
    if (isFacturable(d)) {
      totalIngresos += Math.abs(Number(d.ingresos) || 0);
      totalCosto    += Math.abs(Number(d.costo) || 0);
    }
  });
  if (totalIngresos <= 0) return 0;
  return (1 - totalCosto / totalIngresos) * 100;
};

export const analizarObservacionIngreso = (obs: unknown): boolean => {
  if (!obs) return false;
  const text = String(obs)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const keywordMatch =
    /(ingreso el|ingreso en|nuevo ingreso|fecha de ingreso|por ingreso|dias porque ingreso|ingresa el|ingreso a|ingreso \d)/.test(text);
  const ingresoDiasMatch =
    text.includes('ingreso') && (text.includes('dias') || text.includes('proporcional'));
  return keywordMatch || ingresoDiasMatch;
};

// ─── Manejo de periodos ───────────────────────────────────────
const _norm = (p: string) =>
  String(p).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export const getQuarter = (periodo: string): string => {
  if (!periodo) return 'Otro';
  const p = _norm(periodo);
  if (p.includes('ene') || p.includes('jan') || p.includes('feb') || p.includes('mar')) return 'Q1';
  if (p.includes('abr') || p.includes('apr') || p.includes('may') || p.includes('jun')) return 'Q2';
  if (p.includes('jul') || p.includes('ago') || p.includes('aug') || p.includes('sep')) return 'Q3';
  if (p.includes('oct') || p.includes('nov') || p.includes('dic') || p.includes('dec')) return 'Q4';
  if (p.includes('q1')) return 'Q1';
  if (p.includes('q2')) return 'Q2';
  if (p.includes('q3')) return 'Q3';
  if (p.includes('q4')) return 'Q4';

  const yyyymm = p.match(/\d{4}[-/](\d{2})/);
  if (yyyymm) {
    const m = parseInt(yyyymm[1], 10);
    if (m <= 3)  return 'Q1';
    if (m <= 6)  return 'Q2';
    if (m <= 9)  return 'Q3';
    return 'Q4';
  }
  return 'Otro';
};

/** Devuelve un número YYYYMM para ordenar periodos cronológicamente */
export const getYYYYMM = (p: string): number => {
  if (!p) return 0;
  const norm = _norm(p);
  let y = new Date().getFullYear();
  let m = 12;

  const yearMatch = norm.match(/\d{4}/);
  if (yearMatch) y = parseInt(yearMatch[0], 10);
  else {
    const yyMatch = norm.match(/[/-](\d{2})$/);
    if (yyMatch) y = 2000 + parseInt(yyMatch[1], 10);
  }

  const MONTH_MAP: Record<string, number> = {
    ene: 1, jan: 1, feb: 2, mar: 3,
    abr: 4, apr: 4, may: 5, jun: 6,
    jul: 7, ago: 8, aug: 8, sep: 9,
    oct: 10, nov: 11, dic: 12, dec: 12,
    q1: 3, q2: 6, q3: 9, q4: 12,
  };

  for (const [key, val] of Object.entries(MONTH_MAP)) {
    if (norm.includes(key)) { m = val; return y * 100 + m; }
  }

  const parts = norm.split(/[/-]/);
  if (parts.length === 2) {
    m = parts[0].length === 4 ? parseInt(parts[1], 10) : parseInt(parts[0], 10);
  } else if (parts.length === 3) {
    m = parts[0].length === 4 ? parseInt(parts[1], 10) : parseInt(parts[1], 10);
  } else if (parts.length === 1 && !isNaN(parseInt(parts[0]))) {
    m = parseInt(parts[0], 10);
  }

  return y * 100 + m;
};

export const formatPeriodLabel = (periodo: string): string => {
  if (!periodo) return 'Desconocido';
  const p = String(periodo).trim();
  const MESES = [
    'Enero','Febrero','Marzo','Abril','Mayo','Junio',
    'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
  ];

  // dd/mm/yyyy o dd-mm-yyyy
  let match = p.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (match) {
    let m = parseInt(match[2], 10);
    let y = parseInt(match[3], 10);
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12) return `${MESES[m - 1]} ${y}`;
  }

  // yyyy/mm/dd
  match = p.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (match) {
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (m >= 1 && m <= 12) return `${MESES[m - 1]} ${y}`;
  }

  // mm/yyyy o yyyy/mm
  match = p.match(/^(\d{1,2})[/-](\d{4})$/) || p.match(/^(\d{4})[/-](\d{1,2})$/);
  if (match) {
    const [a, b] = [parseInt(match[1], 10), parseInt(match[2], 10)];
    const [y, m] = a > 12 ? [a, b] : [b, a];
    if (m >= 1 && m <= 12) return `${MESES[m - 1]} ${y}`;
  }

  return p.charAt(0).toUpperCase() + p.slice(1);
};

export const isInvalidPeriod = (p: unknown): boolean => {
  if (!p || typeof p !== 'string') return true;
  const lp = p.toLowerCase();
  return (
    lp.includes('hora') || lp.includes('usd') ||
    lp.includes('ctc') || lp.includes('hrs') || lp === 'mes'
  );
};

export const isCurrentMonth = (periodo: string): boolean => {
  if (!periodo) return false;
  const p = _norm(periodo);
  const now = new Date();
  const y   = now.getFullYear();
  const mo  = now.getMonth() + 1;
  const mPad   = mo.toString().padStart(2, '0');
  const mNames = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const mName  = mNames[mo - 1];

  const yearMatch = p.match(/\d{4}/);
  if (yearMatch && yearMatch[0] !== y.toString()) return false;

  const withoutYear = p.replace(/\d{4}/, '');
  const hasNumMonth = new RegExp(`\\b${mPad}\\b|\\b${mo}\\b`).test(withoutYear);
  return hasNumMonth || p.includes(mName);
};

// ─── Parseo de CSV ────────────────────────────────────────────
/** Parser interno de línea CSV que respeta comillas */
const parseCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"')                    { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes)  { result.push(cell.trim()); cell = ''; }
    else                               { cell += ch; }
  }
  result.push(cell.trim());
  return result;
};

const HEADER_KEYWORDS = [
  'nombre','rol','perfil','seniority','coe','centro','ingreso','margen',
  'valor','tarifa','horas','tipo','mes','periodo','asignacion','asignadas',
  'motivo','ajuste','observacion','comentario','nota','costo',
];

const normalizeHeader = (h: string): string => {
  const norm = h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (norm.includes('nombre'))                              return 'nombre';
  if (norm.includes('rol') || norm.includes('perfil'))      return 'rol';
  if (norm.includes('seniority') || norm.includes('nivel')) return 'seniority';
  if (norm.includes('centro') || norm.includes('coe'))      return 'coe';
  if (norm.includes('fecha') && norm.includes('ingreso'))   return 'fechaIngreso';
  if (norm === 'margen' || norm.includes('margen'))         return 'margen';
  if (norm.includes('valor real') || norm.includes('ingreso')) return 'ingresos';
  if ((norm.includes('tarifa') || norm.includes('rate')) && !norm.includes('hora')) return 'tarifa';
  if (norm.includes('horas') && norm.includes('asignadas'))     return 'horasAsignadas';
  if (norm.includes('horas') && norm.includes('reconocid'))     return 'horasReconocidas';
  if (norm.includes('tipo') && (norm.includes('reconocimiento') || norm.includes('novedad'))) return 'tipoNoReconocimiento';
  if (norm.includes('motivo') && norm.includes('ajuste'))       return 'motivoAjuste';
  if (norm.includes('observacion') || norm.includes('comentario') || norm.includes('nota')) return 'observacion';
  if (norm === 'mes' || norm.includes('periodo'))               return 'periodo';
  if (norm.includes('asignacion') || norm.includes('tipo asignacion')) return 'tipoAsignacion';
  if (
    norm === 'costo usd' || norm === 'costos usd' || norm === 'costo' || norm === 'costos' ||
    (norm.includes('costo') && !norm.includes('centro') && !norm.includes('reconoci'))
  ) return 'costo';
  return h;
};

const NUMERIC_FIELDS = new Set(['margen','ingresos','costo','tarifa','horasReconocidas','horasAsignadas']);

const parseNumericField = (val: string, fieldName: string): number | null => {
  let strVal = String(val).toUpperCase().trim();
  if (!strVal || strVal.includes('DIV') || strVal.includes('N/A') || strVal === '-') return null;

  const isPercentage = strVal.includes('%');
  let cleanNum = strVal.replace(/[^0-9.,-]/g, '');
  if (!cleanNum || cleanNum === '-') return null;

  if (cleanNum.includes('.') && cleanNum.includes(',')) {
    cleanNum = cleanNum.lastIndexOf(',') > cleanNum.lastIndexOf('.')
      ? cleanNum.replace(/\./g, '').replace(',', '.')
      : cleanNum.replace(/,/g, '');
  } else if (cleanNum.includes(',')) {
    const parts = cleanNum.split(',');
    cleanNum =
      parts.length > 2 || parts[parts.length - 1].length === 3
        ? cleanNum.replace(/,/g, '')
        : cleanNum.replace(',', '.');
  } else if (cleanNum.includes('.')) {
    const parts = cleanNum.split('.');
    if (parts.length > 2 || parts[parts.length - 1].length === 3)
      cleanNum = cleanNum.replace(/\./g, '');
  }

  let numVal = parseFloat(cleanNum);
  if (isNaN(numVal)) return null;

  if (fieldName === 'margen' && !isPercentage && numVal > -1 && numVal < 1 && numVal !== 0)
    numVal *= 100;

  return numVal;
};

export const parseCSV = (
  text: string
): { data: ParsedRow[]; error?: string } => {
  const lines = text.split(/\r?\n/);
  if (lines.length < 2) return { data: [], error: 'El archivo parece estar vacío o no es un CSV válido.' };

  // Detectar fila de cabecera automáticamente (primeras 20 líneas)
  let headerRowIndex = 0;
  let maxMatches = 0;
  let rawHeaders: string[] = [];
  const scanLimit = Math.min(lines.length, 20);

  for (let i = 0; i < scanLimit; i++) {
    if (!lines[i].trim()) continue;
    const parsed = parseCSVLine(lines[i]);
    const matches = parsed.filter(cell => {
      const n = cell.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
      return HEADER_KEYWORDS.some(kw => n.includes(kw));
    }).length;
    if (matches > maxMatches) {
      maxMatches = matches;
      headerRowIndex = i;
      rawHeaders = parsed;
    }
  }

  const headers = rawHeaders.map(normalizeHeader);

  const parsedData: ParsedRow[] = [];
  for (let i = headerRowIndex + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const currentLine = parseCSVLine(lines[i]);
    const obj: Record<string, unknown> = {};
    for (let j = 0; j < headers.length; j++) {
      const raw = currentLine[j] ?? '';
      obj[headers[j]] = NUMERIC_FIELDS.has(headers[j])
        ? parseNumericField(raw, headers[j])
        : raw;
    }
    obj.id = obj.id ?? i;
    parsedData.push(obj as ParsedRow);
  }

  return { data: parsedData };
};
