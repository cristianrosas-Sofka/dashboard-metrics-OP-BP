import React, { useState, useMemo, useRef, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KPICards } from "@/components/dashboard/KPICards";
import { FilterBar } from "@/components/dashboard/FilterBar";
import { PeopleStatusTab } from "@/components/dashboard/PeopleStatusTab";
import { MarginAnalysisTab } from "@/components/dashboard/MarginAnalysisTab";
import { WeeklyChangesTab } from "@/components/dashboard/WeeklyChangesTab";
import { NonRecognizedTab } from "@/components/dashboard/NonRecognizedTab";
import { mockPeople, mockFinancialRecords } from "@/data/mockData";
import { computeKPIs } from "@/lib/calculations";
import { FilterState } from "@/types/dashboard";
import { 
  BarChart3, Users, TrendingUp, Clock, AlertTriangle, 
  DollarSign, TrendingDown, ArrowUpRight, ArrowDownRight, 
  AlertCircle, Upload, Calendar, Search, Filter, UserPlus, Clock4,
  Target, BarChart4, Link, RefreshCw, History, CheckCircle, PlusCircle, MinusCircle,
  Menu, LayoutDashboard, Briefcase, X
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, ReferenceLine
} from 'recharts';

// ==========================================
// 1. LÓGICA DE NEGOCIO Y REGLAS
// ==========================================
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

const calcularCostoNoReconocido = (row: any) => {
  const tipo = (row.tipoNoReconocimiento || '').toString().trim().toLowerCase();
  const horasReconocidas = row.horasReconocidas === null ? 0 : Number(row.horasReconocidas) || 0;
  const isNovedadValida = tipo && tipo !== '0' && tipo !== 'n/a' && tipo !== 'na' && tipo !== 'no' && tipo !== '-';
  
  if (isNovedadValida && horasReconocidas <= 0) {
    return Number(row.tarifa) || 0;
  }
  return 0;
};

const tieneMotivoAjuste = (val: any) => {
  if (!val) return false;
  const str = val.toString().trim().toLowerCase();
  return str !== '' && str !== 'n/a' && str !== 'na' && str !== '-' && str !== '0';
};

const esPersonaValidaParaHeadcount = (d: any) => {
  const hAsig = Number(d.horasAsignadas) || 0;
  const hRec = Number(d.horasReconocidas) || 0;
  const ing = Number(d.ingresos) || 0;
  if (hAsig === 0 && hRec === 0 && ing === 0) return false;
  return true;
};

const isProyectado = (row: any) => {
  const str = `${row.nombre || ''} ${row.rol || ''} ${row.tipoAsignacion || ''}`.toLowerCase();
  return str.includes('proyectado') || str.includes('tbd');
};

const isValidForMargin = (row: any) => {
  if (isProyectado(row)) return false;
  if (Number(row.ingresos) <= 0) return false; 
  return true;
};

const calculateGMDirecto = (data: any[]) => {
  let totalIngresos = 0;
  let totalCosto = 0;
  data.forEach(d => {
    if (d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE')) {
      totalIngresos += Math.abs(Number(d.ingresos) || 0);
      totalCosto += Math.abs(Number(d.costo) || 0);
    }
  });
  if (totalIngresos <= 0) return 0;
  return (1 - (totalCosto / totalIngresos)) * 100;
};

const formatCurrency = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(value || 0);

const formatCompactCurrency = (value: number) => {
  if (!value) return '$0';
  if (value >= 1000000) return `$${(value / 1000000).toFixed(1)} M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(1)} K`;
  return formatCurrency(value);
};

const getInitials = (name: string) => {
  if (!name) return 'NA';
  return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
};

const getBaseRole = (rolStr: any) => {
  if (!rolStr) return 'Sin Rol';
  let clean = String(rolStr).replace(/\b(jr\.?|junior|ssr\.?|semi[\s-]?senior|sr\.?|senior|mid|middle)\b/gi, '');
  clean = clean.replace(/[\-\(\)]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean || 'Sin Rol';
};

const analizarObservacionIngreso = (obs: any) => {
  if (!obs) return false;
  const text = String(obs).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const keywordMatch = /(ingreso el|ingreso en|nuevo ingreso|fecha de ingreso|por ingreso|dias porque ingreso|ingresa el|ingreso a|ingreso \d)/.test(text);
  const ingresoDiasMatch = text.includes('ingreso') && (text.includes('dias') || text.includes('proporcional'));
  return keywordMatch || ingresoDiasMatch;
};

const getQuarter = (periodo: string) => {
  if (!periodo) return 'Otro';
  const p = String(periodo).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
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
    if (m <= 3) return 'Q1';
    if (m <= 6) return 'Q2';
    if (m <= 9) return 'Q3';
    return 'Q4';
  }

  const parts = p.split(/[\/\-]/);
  if (parts.length === 2 || parts.length === 3) {
    let m = parseInt(parts.length === 3 ? parts[1] : parts[0], 10);
    if (m >= 1 && m <= 3) return 'Q1';
    if (m >= 4 && m <= 6) return 'Q2';
    if (m >= 7 && m <= 9) return 'Q3';
    if (m >= 10 && m <= 12) return 'Q4';
  }

  if (/^0?[1-3]$/.test(p)) return 'Q1';
  if (/^0?[4-6]$/.test(p)) return 'Q2';
  if (/^0?[7-9]$/.test(p)) return 'Q3';
  if (/^1[0-2]$/.test(p)) return 'Q4';

  return 'Otro';
};

const getYYYYMM = (p: string) => {
  if (!p) return 0;
  const norm = String(p).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  let y = new Date().getFullYear();
  let m = 12;

  const yearMatch = norm.match(/\d{4}/);
  if (yearMatch) y = parseInt(yearMatch[0], 10);
  else {
    const yyMatch = norm.match(/[\/\-](\d{2})$/);
    if (yyMatch) y = 2000 + parseInt(yyMatch[1], 10);
  }

  if (norm.includes('ene') || norm.includes('jan')) m = 1;
  else if (norm.includes('feb')) m = 2;
  else if (norm.includes('mar')) m = 3;
  else if (norm.includes('abr') || norm.includes('apr')) m = 4;
  else if (norm.includes('may')) m = 5;
  else if (norm.includes('jun')) m = 6;
  else if (norm.includes('jul')) m = 7;
  else if (norm.includes('ago') || norm.includes('aug')) m = 8;
  else if (norm.includes('sep')) m = 9;
  else if (norm.includes('oct')) m = 10;
  else if (norm.includes('nov')) m = 11;
  else if (norm.includes('dic') || norm.includes('dec')) m = 12;
  else if (norm.includes('q1')) m = 3;
  else if (norm.includes('q2')) m = 6;
  else if (norm.includes('q3')) m = 9;
  else if (norm.includes('q4')) m = 12;
  else {
    let parts = norm.split(/[\/\-]/);
    if (parts.length === 2) {
      if (parts[0].length === 4) m = parseInt(parts[1], 10);
      else m = parseInt(parts[0], 10);
    } else if (parts.length === 3) {
      if (parts[0].length === 4) m = parseInt(parts[1], 10);
      else m = parseInt(parts[1], 10);
    } else if (parts.length === 1 && !isNaN(parseInt(parts[0]))) {
      m = parseInt(parts[0], 10);
    }
  }

  return y * 100 + m;
};

const formatPeriodLabel = (periodo: string) => {
  if (!periodo) return 'Desconocido';
  const p = String(periodo).trim();
  const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  let match = p.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (match) {
    let m = parseInt(match[2], 10);
    let y = parseInt(match[3], 10);
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12) return `${meses[m - 1]} ${y}`;
  }

  match = p.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (match) {
    let y = parseInt(match[1], 10);
    let m = parseInt(match[2], 10);
    if (m >= 1 && m <= 12) return `${meses[m - 1]} ${y}`;
  }

  match = p.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (match) {
    let m = parseInt(match[1], 10);
    let y = parseInt(match[2], 10);
    if (m >= 1 && m <= 12) return `${meses[m - 1]} ${y}`;
  }
  match = p.match(/^(\d{4})[\/\-](\d{1,2})$/);
  if (match) {
    let y = parseInt(match[1], 10);
    let m = parseInt(match[2], 10);
    if (m >= 1 && m <= 12) return `${meses[m - 1]} ${y}`;
  }

  return p.charAt(0).toUpperCase() + p.slice(1);
};

// ==========================================
// 2. COMPONENTE PRINCIPAL
// ==========================================

export default function Index() {
  // Navegación principal y Layout
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeView, setActiveView] = useState<'operacion' | 'financiera'>('operacion');

  const [appData, setAppData] = useState<any[]>([]);
  const [baselineData, setBaselineData] = useState<any[]>([]); 
  
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');
  const [selectedGlobalPeriods, setSelectedGlobalPeriods] = useState<string[]>([]);
  const [isGlobalDropdownOpen, setIsGlobalDropdownOpen] = useState(false);
  const [isUsingRealData, setIsUsingRealData] = useState(false);
  const [worstMarginFilter, setWorstMarginFilter] = useState<string>('top5');
  
  // NUEVO: Estados Módulo Financiero (Incluyendo OPR)
  const [finInputs, setFinInputs] = useState({
    budgetRevenue: 1655899,
    budgetCost: 931555,
    gestionCuenta: 56659,
    gestionTransversal: 37442,
    otrosCostos: 11915,
    opr: 0 // Nuevo campo requerido
  });

  const handleFinInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFinInputs(prev => ({ ...prev, [name]: value }));
  };

  // Estados de Integración
  const [sheetUrl, setSheetUrl] = useState('');
  const [showSheetModal, setShowSheetModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filtros UI
  const [filterCoe, setFilterCoe] = useState<string>('Todos');
  const [filterRol, setFilterRol] = useState<string>('Todos');
  const [filterSeniority, setFilterSeniority] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // --- INICIALIZAR DESDE CACHÉ ---
  useEffect(() => {
    const savedBaselineStr = localStorage.getItem('dashboard_snapshot_data');
    if (savedBaselineStr) {
      try {
        const parsed = JSON.parse(savedBaselineStr);
        setBaselineData(parsed);
      } catch (e) {}
    }

    const savedUrl = localStorage.getItem('dashboard_sheet_url');
    if (savedUrl) {
      setSheetUrl(savedUrl);
      syncWithGoogleSheets(savedUrl);
    }
  }, []);

  // --- MOTOR CENTRAL DE LECTURA Y LIMPIEZA DE CSV ---
  const processRawCSV = (text: string) => {
    const lines = text.split(/\r?\n/);
    if (lines.length < 2) {
      setErrorMsg("El archivo parece estar vacío o no es un CSV válido.");
      return;
    }

    const parseCSVLine = (line: string) => {
      const result = [];
      let cell = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') {
          inQuotes = !inQuotes;
        } else if (line[i] === ',' && !inQuotes) {
          result.push(cell.trim());
          cell = '';
        } else {
          cell += line[i];
        }
      }
      result.push(cell.trim());
      return result;
    };

    let headerRowIndex = 0;
    let maxMatches = 0;
    let rawHeaders: string[] = [];

    const keywords = ['nombre', 'rol', 'perfil', 'seniority', 'coe', 'centro', 'ingreso', 'margen', 'valor', 'tarifa', 'horas', 'tipo', 'mes', 'periodo', 'asignacion', 'asignadas', 'motivo', 'ajuste', 'observacion', 'comentario', 'nota', 'costo'];

    const scanLimit = Math.min(lines.length, 20);
    for (let i = 0; i < scanLimit; i++) {
      if (!lines[i].trim()) continue;
      const currentLineParsed = parseCSVLine(lines[i]);
      let matches = 0;
      currentLineParsed.forEach(cell => {
        const norm = cell.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        if (keywords.some(kw => norm.includes(kw))) matches++;
      });
      if (matches > maxMatches) {
        maxMatches = matches;
        headerRowIndex = i;
        rawHeaders = currentLineParsed;
      }
    }
    
    const normalizeHeader = (h: string) => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const headers = rawHeaders.map(h => {
      const norm = normalizeHeader(h);
      if (norm.includes('nombre')) return 'nombre';
      if (norm.includes('rol') || norm.includes('perfil')) return 'rol';
      if (norm.includes('seniority') || norm.includes('nivel')) return 'seniority';
      if (norm.includes('centro') || norm.includes('coe')) return 'coe'; 
      if (norm.includes('fecha') && norm.includes('ingreso')) return 'fechaIngreso';
      if (norm === 'margen' || norm.includes('margen')) return 'margen';
      if (norm.includes('valor real') || norm.includes('ingreso')) return 'ingresos'; 
      if ((norm.includes('tarifa') || norm.includes('rate')) && !norm.includes('hora')) return 'tarifa';
      if (norm.includes('horas') && norm.includes('asignadas')) return 'horasAsignadas'; 
      if (norm.includes('horas') && norm.includes('reconocid')) return 'horasReconocidas'; 
      if (norm.includes('tipo') && (norm.includes('reconocimiento') || norm.includes('novedad'))) return 'tipoNoReconocimiento'; 
      if (norm.includes('motivo') && norm.includes('ajuste')) return 'motivoAjuste'; 
      if (norm.includes('observacion') || norm.includes('comentario') || norm.includes('nota')) return 'observacion'; 
      if (norm === 'mes' || norm.includes('periodo')) return 'periodo'; 
      if (norm.includes('asignacion') || norm.includes('tipo asignacion')) return 'tipoAsignacion'; 
      if (norm === 'costo usd' || norm === 'costos usd' || norm === 'costo' || norm === 'costos' || (norm.includes('costo') && !norm.includes('centro') && !norm.includes('reconoci'))) return 'costo';
      return h; 
    });

    const parsedData: any[] = [];
    for (let i = headerRowIndex + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const currentLine = parseCSVLine(lines[i]);
      const obj: any = {};
      for (let j = 0; j < headers.length; j++) {
        let val: any = currentLine[j] || '';
        if (['margen', 'ingresos', 'costo', 'tarifa', 'horasReconocidas', 'horasAsignadas'].includes(headers[j])) {
          let strVal = String(val).toUpperCase().trim();
          if (strVal === '' || strVal.includes('DIV') || strVal.includes('N/A') || strVal === '-') {
            val = null;
          } else {
            let isPercentage = strVal.includes('%');
            let cleanNum = strVal.replace(/[^0-9.,-]/g, ''); 
            if (cleanNum === '' || cleanNum === '-') {
              val = null;
            } else {
              if (cleanNum.includes('.') && cleanNum.includes(',')) {
                if (cleanNum.lastIndexOf(',') > cleanNum.lastIndexOf('.')) cleanNum = cleanNum.replace(/\./g, '').replace(',', '.');
                else cleanNum = cleanNum.replace(/,/g, '');
              } else if (cleanNum.includes(',')) {
                const parts = cleanNum.split(',');
                if (parts.length > 2 || parts[parts.length - 1].length === 3) cleanNum = cleanNum.replace(/,/g, '');
                else cleanNum = cleanNum.replace(/,/g, '.');
              } else if (cleanNum.includes('.')) {
                const parts = cleanNum.split('.');
                if (parts.length > 2 || parts[parts.length - 1].length === 3) cleanNum = cleanNum.replace(/\./g, '');
              }
              
              let numVal = parseFloat(cleanNum);
              if (!isNaN(numVal)) {
                if (headers[j] === 'margen') {
                  if (!isPercentage && numVal > -1 && numVal < 1 && numVal !== 0) numVal = numVal * 100;
                }
                val = numVal;
              } else val = null;
            }
          }
        }
        obj[headers[j]] = val;
      }
      obj.id = obj.id || i;
      parsedData.push(obj);
    }

    if (appData.length > 0) {
      setBaselineData(appData);
      localStorage.setItem('dashboard_snapshot_data', JSON.stringify(appData));
    } else {
      const savedSnapshotStr = localStorage.getItem('dashboard_snapshot_data');
      if (savedSnapshotStr) {
        try { setBaselineData(JSON.parse(savedSnapshotStr)); } catch(e){}
      } else {
        setBaselineData(parsedData);
        localStorage.setItem('dashboard_snapshot_data', JSON.stringify(parsedData));
      }
    }

    setAppData(parsedData);
    setIsUsingRealData(true);
    
    const isInvalidPeriod = (p: string) => {
      if (!p || typeof p !== 'string') return true;
      const lowerP = p.toLowerCase();
      return lowerP.includes('hora') || lowerP.includes('usd') || lowerP.includes('ctc') || lowerP.includes('hrs') || lowerP === 'mes';
    };

    const periods = [...new Set(parsedData.map(d => d.periodo))].filter(p => !isInvalidPeriod(p)).sort((a, b) => getYYYYMM(b as string) - getYYYYMM(a as string));
    if (periods.length > 0) setSelectedPeriod(periods[0] as string);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      processRawCSV(text);
    };
    reader.readAsText(file);
  };

  const syncWithGoogleSheets = async (url: string) => {
    if (!url) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("No se pudo obtener el archivo");
      const text = await response.text();
      processRawCSV(text);
      localStorage.setItem('dashboard_sheet_url', url);
      setShowSheetModal(false);
    } catch (err) {
      console.error(err);
      setErrorMsg('Error al conectar. Verifica que el enlace sea un CSV válido publicado en la web.');
    } finally {
      setIsLoading(false);
    }
  };

  const periodChanges = useMemo(() => {
    if (!baselineData || baselineData.length === 0 || baselineData === appData) return [];

    const oldPeriodData = baselineData.filter(d => d.periodo === selectedPeriod);
    const newPeriodData = appData.filter(d => d.periodo === selectedPeriod);

    const groupData = (data: any[]) => {
      const map = new Map();
      data.forEach(d => {
        if (!d.tipoAsignacion || !d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE')) return;

        const hAsig = Number(d.horasAsignadas) || 0;
        const hRec = Number(d.horasReconocidas) || 0;
        const ing = Number(d.ingresos) || 0;
        const cNoRec = calcularCostoNoReconocido(d);
        
        if (hAsig === 0 && hRec === 0 && ing === 0 && cNoRec === 0) return;

        const name = d.nombre.trim();
        if (!map.has(name)) {
          map.set(name, {
            horasAsignadas: hAsig,
            horasReconocidas: hRec,
            ingresos: ing,
            costoNoReconocido: cNoRec,
            novedades: new Set(),
            tieneHorasExtras: (hAsig === 0 && hRec > 0)
          });
        } else {
          const existing = map.get(name);
          existing.horasAsignadas += hAsig;
          existing.horasReconocidas += hRec;
          existing.ingresos += ing;
          existing.costoNoReconocido += cNoRec;
          if (hAsig === 0 && hRec > 0) {
            existing.tieneHorasExtras = true;
          }
        }
        
        const nov = String(d.tipoNoReconocimiento || '').trim();
        if (nov && nov !== '0' && nov.toLowerCase() !== 'n/a' && nov !== '-') {
          map.get(name).novedades.add(nov);
        }
      });
      return map;
    };

    const oldMap = groupData(oldPeriodData);
    const newMap = groupData(newPeriodData);
    const changes: any[] = [];

    newMap.forEach((newVals, name) => {
      const oldVals = oldMap.get(name);
      
      if (!oldVals) {
         changes.push({ id: Math.random(), type: 'added', msg: `${name}: Se registró un nuevo perfil facturable.` });
      } else {
         const diffIngresos = newVals.ingresos - oldVals.ingresos;
         const diffHorasRec = newVals.horasReconocidas - oldVals.horasReconocidas;
         
         if (Math.abs(diffIngresos) > 1) { 
           const dir = diffIngresos > 0 ? 'up' : 'down';
           const signo = diffIngresos > 0 ? '+' : '';
           let extraMsg = '';
           
           if (newVals.tieneHorasExtras && diffHorasRec > 0) {
             extraMsg = ` (Incluye horas extras facturadas)`;
           } else if (diffHorasRec !== 0) {
             extraMsg = ` (Por cambio de ${diffHorasRec > 0 ? '+' : ''}${diffHorasRec}h reconocidas)`;
           }

           changes.push({ 
             id: Math.random(), 
             type: dir, 
             msg: `${name}: El Reconocimiento varió de ${formatCurrency(oldVals.ingresos)} a ${formatCurrency(newVals.ingresos)} [${signo}${formatCurrency(diffIngresos)}]${extraMsg}.` 
           });
         }

         const diffCosto = newVals.costoNoReconocido - oldVals.costoNoReconocido;
         if (diffCosto > 0) {
           const novs = Array.from(newVals.novedades).join(', ') || 'Novedad';
           changes.push({ id: Math.random(), type: 'negative', msg: `${name}: Pérdida de -${formatCurrency(diffCosto)} en facturación (Costo no reconocido) por: ${novs}.` });
         } else if (diffCosto < 0) {
           changes.push({ id: Math.random(), type: 'positive', msg: `${name}: Se recuperaron +${formatCurrency(Math.abs(diffCosto))} que antes estaban reportados como costo no reconocido.` });
         }
      }
    });

    oldMap.forEach((oldVals, name) => {
       if (!newMap.has(name)) {
          changes.push({ id: Math.random(), type: 'removed', msg: `${name}: Desapareció o dejó de ser facturable en la base de datos.` });
       }
    });

    return changes;
  }, [baselineData, appData, selectedPeriod]);

  const setAsBaseline = () => {
    setBaselineData(appData);
    localStorage.setItem('dashboard_snapshot_data', JSON.stringify(appData));
  };

  const isInvalidPeriod = (p: string) => {
    if (!p || typeof p !== 'string') return true;
    const lowerP = p.toLowerCase();
    return lowerP.includes('hora') || lowerP.includes('usd') || lowerP.includes('ctc') || lowerP.includes('hrs') || lowerP === 'mes';
  };
  
  const periodosDisponibles = [...new Set(appData.map(d => d.periodo))].filter(p => !isInvalidPeriod(p as string)).sort((a, b) => getYYYYMM(b as string) - getYYYYMM(a as string));
  
  const uniqueCOEs = [...new Set(appData.map(d => d.coe).filter(Boolean))].sort();
  const uniqueRoles = [...new Set(appData.map(d => getBaseRole(d.rol)).filter(Boolean))].sort();
  const uniqueSeniorities = [...new Set(appData.map(d => d.seniority).filter(Boolean))].sort();

  const currentDataRaw = useMemo(() => appData.filter(d => d.periodo === selectedPeriod), [appData, selectedPeriod]);
  const previousPeriod = periodosDisponibles[periodosDisponibles.indexOf(selectedPeriod) + 1] || null;
  const previousDataRaw = useMemo(() => appData.filter(d => d.periodo === previousPeriod), [appData, previousPeriod]);

  const applyFilters = (data: any[]) => data.filter(d => {
    if (filterCoe !== 'Todos' && d.coe !== filterCoe) return false;
    if (filterRol !== 'Todos' && getBaseRole(d.rol) !== filterRol) return false;
    if (filterSeniority !== 'Todos' && d.seniority !== filterSeniority) return false;
    if (searchQuery && !String(d.nombre).toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const currentData = useMemo(() => applyFilters(currentDataRaw), [currentDataRaw, filterCoe, filterRol, filterSeniority, searchQuery]);
  const previousData = useMemo(() => applyFilters(previousDataRaw), [previousDataRaw, filterCoe, filterRol, filterSeniority, searchQuery]);

  const facturablesCurrent = currentData.filter(d => d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d));
  
  const totalIngresos = currentData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
  const totalIngresosPrev = previousData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
  const diffIngresos = totalIngresos - totalIngresosPrev;
  const diffIngresosPorcentaje = totalIngresosPrev === 0 ? 0 : (diffIngresos / totalIngresosPrev) * 100;
  
  const totalCostoNoReconocido = currentData.reduce((sum, item) => sum + calcularCostoNoReconocido(item), 0);
  
  const margenPromedio = calculateGMDirecto(currentData);
  const margenPromedioPrev = calculateGMDirecto(previousData);
  const diffMargen = margenPromedio - margenPromedioPrev;

  const headcountTotal = new Set(facturablesCurrent.map(d => d.nombre)).size;

  const globalKpiData = useMemo(() => {
    let data = appData.filter(d => !isInvalidPeriod(d.periodo));
    data = data.filter(d => 
      d.tipoAsignacion && 
      d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE')
    );
    
    if (selectedGlobalPeriods.length > 0) {
      return data.filter(d => selectedGlobalPeriods.includes(d.periodo));
    }
    
    return data;
  }, [appData, selectedGlobalPeriods]);

  const globalIngresos = globalKpiData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
  const globalCostoNoReconocido = globalKpiData.reduce((sum, item) => sum + calcularCostoNoReconocido(item), 0);
  const globalMargenPromedio = calculateGMDirecto(globalKpiData);

  const isCurrentMonth = (periodo: string) => {
    if (!periodo) return false;
    const p = String(periodo).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const mPad = m.toString().padStart(2, '0');
    const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const mName = monthNames[m - 1];

    const yearMatch = p.match(/\d{4}/);
    if (yearMatch && yearMatch[0] !== y.toString()) return false;

    const hasExactNumericMonth = new RegExp(`\\b${mPad}\\b|\\b${m}\\b`).test(p.replace(/\d{4}/, '')); 
    const hasTextMonth = p.includes(mName);

    return hasExactNumericMonth || hasTextMonth;
  };

  const globalPersonalActivo = useMemo(() => {
    const facturablesCurrentMonth = appData.filter(d => 
      isCurrentMonth(d.periodo) && 
      d.tipoAsignacion && 
      d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && 
      esPersonaValidaParaHeadcount(d)
    );
    return new Set(facturablesCurrentMonth.map(d => d.nombre)).size;
  }, [appData]);

  const now = new Date();
  const mesEnCurso = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(now);
  const labelMesEnCurso = mesEnCurso.charAt(0).toUpperCase() + mesEnCurso.slice(1);

  // =========================================================
  // GRÁFICAS PESTAÑA 1 (ESTADO DEL PERSONAL)
  // =========================================================
  const historyData = useMemo(() => {
    const history: any = {};
    appData.forEach(d => {
      if(isInvalidPeriod(d.periodo)) return;
      if (filterCoe !== 'Todos' && d.coe !== filterCoe) return;
      if (filterRol !== 'Todos' && getBaseRole(d.rol) !== filterRol) return;
      if (filterSeniority !== 'Todos' && d.seniority !== filterSeniority) return;

      if(d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d)) {
        if(!history[d.periodo]) history[d.periodo] = new Set();
        history[d.periodo].add(d.nombre);
      }
    });
    return Object.keys(history).map(key => ({
      periodo: key, perfiles: history[key].size
    })).sort((a, b) => getYYYYMM(a.periodo) - getYYYYMM(b.periodo));
  }, [appData, filterCoe, filterRol, filterSeniority]);

  const newHiresHistoryData = useMemo(() => {
    const history: any[] = [];
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => getYYYYMM(a) - getYYYYMM(b));
    let previousNames = new Set<string>();

    sortedPeriods.forEach(period => {
      if(isInvalidPeriod(period)) return;

      const periodData = appData.filter(d => d.periodo === period && d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d));
      const filteredPeriodData = periodData.filter(d => {
        if (filterCoe !== 'Todos' && d.coe !== filterCoe) return false;
        if (filterRol !== 'Todos' && getBaseRole(d.rol) !== filterRol) return false;
        if (filterSeniority !== 'Todos' && d.seniority !== filterSeniority) return false;
        return true;
      });

      const uniqueCurrentNames = Array.from(new Map(filteredPeriodData.map(item => [item.nombre, item])).values());
      let newHiresCount = 0;

      uniqueCurrentNames.forEach(c => {
        if (analizarObservacionIngreso(c.observacion)) {
          newHiresCount++;
        } else if (previousNames.size > 0 && !previousNames.has(c.nombre)) {
          newHiresCount++;
        }
      });

      previousNames = new Set(filteredPeriodData.map(d => d.nombre));
      history.push({ periodo: period, nuevosIngresos: newHiresCount });
    });

    return history;
  }, [appData, periodosDisponibles, filterCoe, filterRol, filterSeniority]);

  const coeDistribution = useMemo(() => {
    const dist: any = {};
    const seen = new Set();
    facturablesCurrent.forEach(d => { 
      const coe = d.coe || 'Sin COE';
      const key = `${coe}-${d.nombre}`; 
      if (!seen.has(key)) { seen.add(key); dist[coe] = (dist[coe] || 0) + 1; }
    });
    return Object.keys(dist).map(key => ({ name: key, value: dist[key] })).sort((a, b) => b.value - a.value);
  }, [facturablesCurrent]);

  const seniorityDistribution = useMemo(() => {
    const dist: any = {};
    const seen = new Set();
    facturablesCurrent.forEach(d => { 
      const sen = d.seniority || 'Sin Seniority';
      const key = `${sen}-${d.nombre}`; 
      if (!seen.has(key)) { seen.add(key); dist[sen] = (dist[sen] || 0) + 1; }
    });
    return Object.keys(dist).map(key => ({ name: key, value: dist[key] })).sort((a, b) => b.value - a.value);
  }, [facturablesCurrent]);

  const roleDistribution = useMemo(() => {
    const dist: any = {};
    const seen = new Set();
    facturablesCurrent.forEach(d => {
      const baseRol = getBaseRole(d.rol);
      const key = `${baseRol}-${d.nombre}`;
      if (!seen.has(key)) { seen.add(key); dist[baseRol] = (dist[baseRol] || 0) + 1; }
    });
    return Object.keys(dist).map(key => ({ name: key, value: dist[key] })).sort((a, b) => b.value - a.value);
  }, [facturablesCurrent]);


  // =========================================================
  // GRÁFICAS PESTAÑA 2 (MARGEN E INGRESOS)
  // =========================================================

  const margenPorRol = useMemo(() => {
    const roles: any = {};
    
    const facturablesConMargen = facturablesCurrent.filter(d => {
      if (!isValidForMargin(d)) return false;
      const rolLower = String(d.rol || '').toLowerCase();
      if (rolLower.includes('(media)') || rolLower.includes('(alta)')) return false;
      return true;
    });

    facturablesConMargen.forEach(d => {
      const baseRol = getBaseRole(d.rol);
      if (!roles[baseRol]) roles[baseRol] = { sum: 0, count: 0 };
      roles[baseRol].sum += d.margen;
      roles[baseRol].count += 1;
    });
    
    return Object.keys(roles)
      .map(key => ({ name: key, Margen: Math.round(roles[key].sum / roles[key].count) }))
      .sort((a, b) => b.Margen - a.Margen);
  }, [facturablesCurrent]);

  const marginTrendData = useMemo(() => {
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => getYYYYMM(a) - getYYYYMM(b));
    
    const dt = new Date();
    const currentYYYYMM = dt.getFullYear() * 100 + (dt.getMonth() + 1);

    let trend: any[] = [];
    sortedPeriods.forEach(period => {
       const pYYYYMM = getYYYYMM(period);
       const isHistorical = pYYYYMM <= currentYYYYMM;
       const isFuture = pYYYYMM >= currentYYYYMM;

       const periodData = appData.filter(d => 
          d.periodo === period && 
          d.tipoAsignacion && 
          d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE')
       );

       let avgMargin = calculateGMDirecto(periodData);

       trend.push({
         periodoOriginal: period,
         periodoLabel: formatPeriodLabel(period),
         margenHistorico: isHistorical ? parseFloat(avgMargin.toFixed(1)) : null,
         margenProyectado: isFuture ? parseFloat(avgMargin.toFixed(1)) : null,
         pYYYYMM
       });
    });

    const lastHistIndex = trend.map(t => t.margenHistorico !== null).lastIndexOf(true);
    const firstProjIndex = trend.findIndex(t => t.margenProyectado !== null);
    
    if (lastHistIndex !== -1 && firstProjIndex !== -1 && lastHistIndex < firstProjIndex) {
      trend[lastHistIndex].margenProyectado = trend[lastHistIndex].margenHistorico;
    }

    return trend;
  }, [appData, periodosDisponibles]);


  const personasOperativas = currentData.filter(d => d.margen !== null && !isNaN(d.margen) && !tieneMotivoAjuste(d.motivoAjuste));
  
  const consolidatePeople = (data: any[]) => {
    const map: any = {};
    data.forEach(d => {
      if(!map[d.nombre]) {
        map[d.nombre] = {...d, ingresosTotales: Number(d.ingresos) || 0, costoTotal: Number(d.costo) || 0};
      } else {
        map[d.nombre].ingresosTotales += (Number(d.ingresos) || 0);
        map[d.nombre].costoTotal += (Number(d.costo) || 0);
      }
    });
    return Object.values(map).map((p: any) => {
       p.margenCalculado = p.ingresosTotales > 0 ? (1 - (p.costoTotal / p.ingresosTotales)) * 100 : 0;
       p.margen = Math.round(p.margenCalculado);
       return p;
    });
  };
  
  const personasConsolidadas = consolidatePeople(personasOperativas);
  
  const top10Márgenes = [...personasConsolidadas].sort((a, b) => b.margenCalculado - a.margenCalculado).slice(0, 10);
  
  let bottomMárgenes = [...personasConsolidadas].sort((a, b) => a.margenCalculado - b.margenCalculado);
  if (worstMarginFilter === 'top5') {
    bottomMárgenes = bottomMárgenes.slice(0, 5);
  } else if (worstMarginFilter === 'lt30') {
    bottomMárgenes = bottomMárgenes.filter((p: any) => p.margenCalculado < 30);
  } else if (worstMarginFilter === '30to40') {
    bottomMárgenes = bottomMárgenes.filter((p: any) => p.margenCalculado >= 30 && p.margenCalculado < 40);
  } else if (worstMarginFilter === '40to50') {
    bottomMárgenes = bottomMárgenes.filter((p: any) => p.margenCalculado >= 40 && p.margenCalculado <= 50);
  } else if (worstMarginFilter === 'gt50') {
    bottomMárgenes = bottomMárgenes.filter((p: any) => p.margenCalculado > 50);
  }

  const uniqueFacturablesCurrent = Array.from(new Map(facturablesCurrent.map(item => [item.nombre, item])).values());
  const facturablesPrevListNames = new Set(previousDataRaw.filter(d => d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d)).map(p => p.nombre));
  
  const nuevosIngresos = uniqueFacturablesCurrent.filter(c => {
    if (analizarObservacionIngreso(c.observacion)) return true;
    if (previousDataRaw.length === 0) return false;
    return !facturablesPrevListNames.has(c.nombre);
  });

  const proyectadosList = Array.from(
    new Map(
      currentData
        .filter(item => {
          const esProy = isProyectado(item);
          const tieneObs = item.observacion && String(item.observacion).trim() !== '' && String(item.observacion).trim().toLowerCase() !== 'n/a' && String(item.observacion).trim() !== '-';
          return esProy && tieneObs;
        })
        .map(item => [item.nombre, item])
    ).values()
  );

  const costosNoReconocidosConsolidados = useMemo(() => {
    const map = new Map();
    currentData.forEach(d => {
      const costo = calcularCostoNoReconocido(d);
      if (costo > 0) {
        if (map.has(d.nombre)) {
          const existing = map.get(d.nombre);
          existing.costoTotalPerdido += costo;
          if (!existing.tiposAgrupados.includes(d.tipoNoReconocimiento)) {
            existing.tiposAgrupados += ` / ${d.tipoNoReconocimiento}`;
          }
        } else {
          map.set(d.nombre, { ...d, costoTotalPerdido: costo, tiposAgrupados: d.tipoNoReconocimiento });
        }
      }
    });
    return Array.from(map.values());
  }, [currentData]);

  const costosPorNovedad = useMemo(() => {
    const map = new Map();
    let totalCosto = 0;

    currentData.forEach(d => {
      const costo = calcularCostoNoReconocido(d);
      if (costo > 0) {
        let tipo = (d.tipoNoReconocimiento || 'Otro').toString().trim();
        tipo = tipo.charAt(0).toUpperCase() + tipo.slice(1).toLowerCase();

        if (map.has(tipo)) {
          map.set(tipo, map.get(tipo) + costo);
        } else {
          map.set(tipo, costo);
        }
        totalCosto += costo;
      }
    });

    const data = Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    return { data, totalCosto };
  }, [currentData]);

  // =========================================================
  // GRÁFICAS PESTAÑA 3 (VARIACIÓN BASE VS ACTUAL)
  // =========================================================

  const snapshotStats = useMemo(() => {
    const oldData = baselineData.filter(d => 
      d.periodo === selectedPeriod && 
      d.tipoAsignacion && 
      d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && 
      esPersonaValidaParaHeadcount(d)
    );
    const newData = appData.filter(d => 
      d.periodo === selectedPeriod && 
      d.tipoAsignacion && 
      d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && 
      esPersonaValidaParaHeadcount(d)
    );

    const baseRev = oldData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
    const currRev = newData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);

    const baseMarg = calculateGMDirecto(oldData);
    const currMarg = calculateGMDirecto(newData);

    return {
      baseRev, currRev, revDelta: currRev - baseRev,
      baseMarg, currMarg, margDelta: currMarg - baseMarg,
      chartDataRev: [
        { name: 'Base Anterior', Valor: baseRev },
        { name: 'Semana Actual', Valor: currRev }
      ],
      chartDataMarg: [
        { name: 'Base Anterior', Valor: parseFloat(baseMarg.toFixed(1)) },
        { name: 'Semana Actual', Valor: parseFloat(currMarg.toFixed(1)) }
      ]
    };
  }, [baselineData, appData, selectedPeriod]);

  const variationData = useMemo(() => {
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => getYYYYMM(a) - getYYYYMM(b));
    const result: any[] = [];
    let prevRev: number | null = null;
    let prevMarg: number | null = null;

    sortedPeriods.forEach(period => {
      const periodData = appData.filter(d =>
        d.periodo === period &&
        d.tipoAsignacion &&
        d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') &&
        esPersonaValidaParaHeadcount(d)
      );

      const rev = periodData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
      const marg = calculateGMDirecto(periodData);

      if (prevRev !== null && prevMarg !== null) {
        result.push({
          periodoLabel: formatPeriodLabel(period),
          ingresosDelta: rev - prevRev,
          margenDelta: parseFloat((marg - prevMarg).toFixed(2)),
          ingresosTotales: rev,
          margenTotal: parseFloat(marg.toFixed(2))
        });
      } else {
        result.push({
          periodoLabel: formatPeriodLabel(period),
          ingresosDelta: 0,
          margenDelta: 0,
          ingresosTotales: rev,
          margenTotal: parseFloat(marg.toFixed(2))
        });
      }
      prevRev = rev;
      prevMarg = marg;
    });

    return result.length > 1 ? result.slice(1) : result;
  }, [appData, periodosDisponibles]);

  const summaryAlerts = useMemo(() => {
    const added = periodChanges.filter(c => c.type === 'added').length;
    const removed = periodChanges.filter(c => c.type === 'removed').length;
    const ups = periodChanges.filter(c => c.type === 'up' || c.type === 'positive').length;
    const downs = periodChanges.filter(c => c.type === 'down' || c.type === 'negative').length;
    
    return [
       { title: 'Nuevos Perfiles', val: added, type: 'added' },
       { title: 'Perfiles Salientes', val: removed, type: 'removed' },
       { title: 'Métricas al Alza', val: ups, type: 'up' },
       { title: 'Alertas y Novedades', val: downs, type: 'down' },
    ];
  }, [periodChanges]);


  const CustomKpiCard = ({ title, value, icon: Icon, trend, trendText, trendType }: any) => (
    <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col justify-between">
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
        <div className="p-2.5 bg-secondary/50 rounded-lg">
          <Icon className="w-5 h-5 text-secondary-foreground" />
        </div>
      </div>
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{value}</h2>
        {trend && (
          <div className="flex items-center gap-2 mt-3">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
              trendType === 'up' ? 'bg-emerald-100 text-emerald-700' : 
              trendType === 'down' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'
            }`}>
              {trendType === 'up' && <ArrowUpRight className="w-3 h-3" />}
              {trendType === 'down' && <ArrowDownRight className="w-3 h-3" />}
              {trend}
            </span>
            <span className="text-xs text-muted-foreground font-medium">{trendText}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      
      {/* MODAL DE CONEXIÓN A GOOGLE SHEETS */}
      {showSheetModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-md border p-6">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-2 text-foreground">
              <Link className="w-5 h-5 text-primary" />
              Conectar con Google Sheets
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Ve a tu documento de Google Sheets, haz clic en <strong>Archivo {'>'} Compartir {'>'} Publicar en la web</strong>. Selecciona la hoja, elige el formato <strong>CSV</strong>, copia el enlace y pégalo aquí.
            </p>
            
            <input 
              type="text" 
              className="w-full bg-background border rounded-lg px-3 py-2 text-sm mb-4 text-foreground focus:ring-2 focus:ring-primary/50 outline-none"
              placeholder="https://docs.google.com/spreadsheets/d/e/2PACX.../pub?output=csv"
              value={sheetUrl}
              onChange={e => setSheetUrl(e.target.value)}
            />

            {errorMsg && (
              <div className="bg-rose-50 border border-rose-100 text-rose-600 text-xs p-3 rounded-lg mb-4 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            <div className="flex justify-end gap-3 mt-6">
              <button 
                onClick={() => setShowSheetModal(false)} 
                className="px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={() => syncWithGoogleSheets(sheetUrl)} 
                disabled={!sheetUrl || isLoading}
                className="px-4 py-2 text-sm font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg flex items-center gap-2 disabled:opacity-50 transition-colors shadow-sm"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
                Sincronizar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY PARA MÓVILES CUANDO EL SIDEBAR ESTÁ ABIERTO */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 md:hidden" 
          onClick={() => setIsSidebarOpen(false)} 
        />
      )}

      {/* SIDEBAR (MENÚ LATERAL) */}
      <aside className={`fixed inset-y-0 left-0 z-50 bg-card border-r shadow-lg transition-all duration-300 flex flex-col
        ${isSidebarOpen ? 'w-64 translate-x-0' : '-translate-x-full'} 
        md:relative md:translate-x-0 ${!isSidebarOpen && 'md:w-[0px] md:overflow-hidden md:border-none'}`}
      >
        <div className="flex items-center gap-3 px-6 py-5 border-b shrink-0">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-md shrink-0 bg-transparent">
            <img 
              src="/logo.jpg" 
              alt="Logo Inteligencia" 
              className="w-full h-full object-contain"
              onError={(e) => { e.currentTarget.src = 'https://placehold.co/40x40/3b82f6/white?text=Logo'; }}
            />
          </div>
          <span className="font-bold text-foreground truncate">Metrics Dashboard</span>
          <button className="md:hidden ml-auto p-1 text-muted-foreground" onClick={() => setIsSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
          <button 
            onClick={() => { setActiveView('operacion'); if(window.innerWidth < 768) setIsSidebarOpen(false); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-semibold text-sm ${activeView === 'operacion' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
          >
            <LayoutDashboard className="w-5 h-5" />
            Gestión Operación
          </button>
          <button 
            onClick={() => { setActiveView('financiera'); if(window.innerWidth < 768) setIsSidebarOpen(false); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-semibold text-sm ${activeView === 'financiera' ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'}`}
          >
            <Briefcase className="w-5 h-5" />
            Financiera
          </button>
        </div>
      </aside>

      {/* CONTENEDOR PRINCIPAL DERECHO */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden relative">
        
        {/* HEADER SUPERIOR */}
        <header className="border-b bg-card px-4 sm:px-6 py-4 sticky top-0 z-20 shrink-0">
          <div className="mx-auto flex max-w-7xl items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
                className="p-2 -ml-2 text-muted-foreground hover:bg-secondary rounded-lg transition-colors"
              >
                <Menu className="w-5 h-5 text-foreground" />
              </button>
              <div>
                <h1 className="text-lg font-bold text-foreground">
                  {activeView === 'operacion' ? 'Gestión Operación' : 'Gestión Financiera'}
                </h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  {activeView === 'operacion' ? 'Seguimiento Financiero y Operativo' : 'Proyección y Gastos Transversales'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <input type="file" accept=".csv" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
              
              {sheetUrl && isUsingRealData && (
                <button 
                  onClick={() => syncWithGoogleSheets(sheetUrl)}
                  disabled={isLoading}
                  title="Sincronizar datos de Google Sheets"
                  className="flex items-center justify-center p-2 sm:px-4 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 sm:mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Actualizar</span>
                </button>
              )}

              <button 
                onClick={() => setShowSheetModal(true)}
                className="flex items-center justify-center p-2 sm:px-4 sm:py-2 bg-secondary hover:bg-secondary/80 text-secondary-foreground rounded-lg text-sm font-semibold transition-colors shadow-sm"
              >
                <Link className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">{sheetUrl ? 'Configurar URL' : 'Conectar Sheets'}</span>
              </button>

              <button 
                onClick={() => fileInputRef.current?.click()}
                className="hidden md:flex items-center gap-2 bg-transparent hover:bg-secondary border border-border text-foreground px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm"
              >
                <Upload className="w-4 h-4" />
                <span>Subir Archivo</span>
              </button>
            </div>
          </div>
        </header>

        {/* ÁREA DE SCROLL DONDE RENDERIZAMOS LAS VISTAS */}
        <main className="flex-1 overflow-y-auto">
          
          {/* ======================================================= */}
          {/* VISTA 1: GESTIÓN OPERACIÓN (El Dashboard Actual) */}
          {/* ======================================================= */}
          {activeView === 'operacion' && (
            <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 pb-12">
              {!isUsingRealData && (
                <div className="bg-blue-50 border border-blue-200 p-6 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4 text-blue-900 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-blue-100 rounded-full shrink-0">
                      <Target className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">¡Bienvenido al Panel Inteligente!</h3>
                      <p className="text-sm mt-1 text-blue-800">
                        Para conectar tu propia base de datos, haz clic en <strong>Conectar Sheets</strong> en la parte superior y pega el enlace CSV de tu hoja de cálculo. Alternativamente, puedes subir tu archivo manualmente.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="whitespace-nowrap px-6 py-2.5 bg-white border border-blue-200 hover:bg-blue-50 text-blue-700 font-bold rounded-lg shadow-sm transition-colors"
                    >
                      Subir Archivo
                    </button>
                    <button 
                      onClick={() => setShowSheetModal(true)}
                      className="whitespace-nowrap px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow transition-colors"
                    >
                      Conectar mi Data
                    </button>
                  </div>
                </div>
              )}

              {isUsingRealData && (
                <div className="bg-primary/5 border border-primary/10 rounded-xl p-5 shadow-sm">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg text-primary">
                        <Target className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-foreground leading-tight">Acumulado Global</h2>
                        <p className="text-sm text-muted-foreground">Métricas integrales de toda la operación</p>
                      </div>
                    </div>
                    
                    <div className="relative">
                      <button 
                        onClick={() => setIsGlobalDropdownOpen(!isGlobalDropdownOpen)}
                        className="flex items-center gap-2 bg-background border border-primary/20 px-4 py-2 rounded-lg shadow-sm hover:bg-secondary/50 transition-colors"
                      >
                        <Filter className="w-4 h-4 text-primary" />
                        <span className="text-sm font-semibold text-foreground">
                          {selectedGlobalPeriods.length === 0 ? 'Todos los meses' : `${selectedGlobalPeriods.length} mes(es) selec.`}
                        </span>
                      </button>

                      {isGlobalDropdownOpen && (
                        <>
                          <div className="fixed inset-0 z-30" onClick={() => setIsGlobalDropdownOpen(false)}></div>
                          <div className="absolute right-0 mt-2 w-56 bg-card border border-border shadow-xl rounded-xl p-2 z-40 flex flex-col max-h-[300px]">
                            <div className="flex justify-between items-center px-2 pb-2 border-b mb-2">
                              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Filtrar Meses</span>
                              {selectedGlobalPeriods.length > 0 && (
                                <button 
                                  onClick={() => setSelectedGlobalPeriods([])}
                                  className="text-[10px] text-primary hover:underline font-semibold"
                                >
                                  Limpiar
                                </button>
                              )}
                            </div>
                            <div className="overflow-y-auto flex-1 px-1 custom-scrollbar space-y-1">
                              {periodosDisponibles.map(p => (
                                <label key={p} className="flex items-center gap-3 px-2 py-2 hover:bg-secondary/50 rounded-lg cursor-pointer transition-colors">
                                  <input 
                                    type="checkbox" 
                                    className="rounded border-primary/30 text-primary focus:ring-primary w-4 h-4"
                                    checked={selectedGlobalPeriods.includes(p)} 
                                    onChange={() => {
                                      setSelectedGlobalPeriods(prev => 
                                        prev.includes(p) ? prev.filter(item => item !== p) : [...prev, p]
                                      );
                                    }} 
                                  />
                                  <span className="text-sm font-medium text-foreground">{formatPeriodLabel(p)}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-background/80 backdrop-blur border border-primary/10 p-5 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Total Ingresos</p>
                        <h3 className="text-xl font-black text-foreground">{formatCurrency(globalIngresos)}</h3>
                      </div>
                      <BarChart4 className="w-7 h-7 text-primary/40 shrink-0 ml-2" />
                    </div>
                    <div className="bg-background/80 backdrop-blur border border-primary/10 p-5 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">GM Directo</p>
                        <h3 className="text-xl font-black text-foreground">{globalMargenPromedio.toFixed(1)}%</h3>
                      </div>
                      <TrendingUp className="w-7 h-7 text-primary/40 shrink-0 ml-2" />
                    </div>
                    <div className="bg-background/80 backdrop-blur border border-primary/10 p-5 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Costo No Reconocido</p>
                        <h3 className="text-xl font-black text-rose-600">{formatCurrency(globalCostoNoReconocido)}</h3>
                      </div>
                      <AlertTriangle className="w-7 h-7 text-rose-500/40 shrink-0 ml-2" />
                    </div>
                    <div className="bg-background/80 backdrop-blur border border-primary/10 p-5 rounded-lg flex items-center justify-between ring-1 ring-primary/20">
                      <div>
                        <p className="text-[11px] font-bold text-primary uppercase tracking-wider mb-1">Personal Activo ({labelMesEnCurso})</p>
                        <h3 className="text-xl font-black text-foreground">{globalPersonalActivo} personas</h3>
                      </div>
                      <Users className="w-7 h-7 text-primary/60 shrink-0 ml-2" />
                    </div>
                  </div>
                </div>
              )}

              {isUsingRealData && (
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-10 mb-2 gap-4 border-b pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-foreground">Operación Mensual</h2>
                    <p className="text-sm text-muted-foreground">Análisis profundo mes a mes</p>
                  </div>
                  {periodosDisponibles.length > 0 && (
                    <div className="flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-xl shadow-sm">
                      <Calendar className="w-5 h-5 text-primary" />
                      <select 
                        className="bg-transparent text-sm font-bold outline-none cursor-pointer border-none focus:ring-0 text-foreground"
                        value={selectedPeriod}
                        onChange={(e) => setSelectedPeriod(e.target.value)}
                      >
                        {periodosDisponibles.map(p => (
                          <option key={p} value={p}>{formatPeriodLabel(p)}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {isUsingRealData && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                    <CustomKpiCard 
                      title="Valor Real USD (Mensual)" value={formatCurrency(totalIngresos)} icon={DollarSign}
                      trend={`${Math.abs(diffIngresosPorcentaje).toFixed(1)}%`} trendType={diffIngresos >= 0 ? 'up' : 'down'} trendText={`vs ${previousPeriod ? formatPeriodLabel(previousPeriod) : 'mes anterior'}`}
                    />
                    <CustomKpiCard 
                      title="GM Directo (Mensual)" value={`${margenPromedio.toFixed(1)}%`} icon={TrendingUp}
                      trend={`${Math.abs(diffMargen).toFixed(1)}%`} trendType={diffMargen >= 0 ? 'up' : 'down'} trendText={`vs ${previousPeriod ? formatPeriodLabel(previousPeriod) : 'mes anterior'}`}
                    />
                    <CustomKpiCard 
                      title="Costo No Reconocido" value={formatCurrency(totalCostoNoReconocido)} icon={TrendingDown}
                      trend="Novedades" trendType="down" trendText="Vacaciones / Incapacidades"
                    />
                    <CustomKpiCard 
                      title="Headcount Total" value={headcountTotal} icon={Users}
                      trend="Personas" trendType="up" trendText="Facturables y Únicos"
                    />
                </div>
              )}

              {isUsingRealData && (
                <div className="bg-card p-4 rounded-xl border shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <Filter className="w-4 h-4 text-muted-foreground hidden md:block" />
                    <span className="text-sm font-semibold text-foreground hidden md:block">Filtros:</span>
                    
                    <select className="bg-secondary/30 border text-sm rounded-lg px-3 py-2 outline-none w-full md:w-auto" value={filterCoe} onChange={e => setFilterCoe(e.target.value)}>
                      <option value="Todos">Todos los COE</option>
                      {uniqueCOEs.map((c: any) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    
                    <select className="bg-secondary/30 border text-sm rounded-lg px-3 py-2 outline-none w-full md:w-auto" value={filterRol} onChange={e => setFilterRol(e.target.value)}>
                      <option value="Todos">Todos los Roles</option>
                      {uniqueRoles.map((r: any) => <option key={r} value={r}>{r}</option>)}
                    </select>
                    
                    <select className="bg-secondary/30 border text-sm rounded-lg px-3 py-2 outline-none w-full md:w-auto" value={filterSeniority} onChange={e => setFilterSeniority(e.target.value)}>
                      <option value="Todos">Todos (Seniority)</option>
                      {uniqueSeniorities.map((s: any) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input 
                      type="text" 
                      placeholder="Buscar persona..." 
                      className="w-full bg-secondary/30 border text-sm rounded-lg pl-9 pr-4 py-2 outline-none focus:ring-2 focus:ring-primary/20"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {isUsingRealData && (
                <Tabs defaultValue="people" className="space-y-4">
                  <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1">
                    <TabsTrigger value="people" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                      <Users className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Estado del Personal</span>
                      <span className="sm:hidden">Personal</span>
                    </TabsTrigger>
                    <TabsTrigger value="margin" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Gestión de Márgenes</span>
                      <span className="sm:hidden">Márgenes</span>
                    </TabsTrigger>
                    <TabsTrigger value="weekly" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Trazabilidad y Log</span>
                      <span className="sm:hidden">Log</span>
                    </TabsTrigger>
                    <TabsTrigger value="nonrec" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Costos No Reconocidos</span>
                      <span className="sm:hidden">No Rec.</span>
                    </TabsTrigger>
                  </TabsList>

                  {/* TAB 1: ESTADO DEL PERSONAL */}
                  <TabsContent value="people" className="space-y-6">
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <div className="mb-6">
                          <h3 className="text-base font-bold text-foreground">Evolución Headcount</h3>
                          <p className="text-xs text-muted-foreground mt-1">Personas facturables confirmadas por periodo</p>
                        </div>
                        <div className="h-[280px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={historyData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0"/>
                              <XAxis dataKey="periodo" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10} tickFormatter={(tick) => formatPeriodLabel(tick)} />
                              <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} />
                              <RechartsTooltip labelFormatter={(label) => formatPeriodLabel(label as string)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                              <Line type="monotone" dataKey="perfiles" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} name="Facturables" />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <div className="mb-6">
                          <h3 className="text-base font-bold text-foreground">Ingresos por Mes</h3>
                          <p className="text-xs text-muted-foreground mt-1">Nuevas incorporaciones confirmadas (histórico)</p>
                        </div>
                        <div className="h-[280px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={newHiresHistoryData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="periodo" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10} tickFormatter={(tick) => formatPeriodLabel(tick)} />
                              <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} />
                              <RechartsTooltip labelFormatter={(label) => formatPeriodLabel(label as string)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} cursor={{fill: '#F1F5F9'}} />
                              <Bar dataKey="nuevosIngresos" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} name="Nuevos Ingresos" />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      
                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-base font-bold text-foreground mb-2">Distribución por COE</h3>
                        <div className="flex-1 min-h-[180px] relative">
                          {coeDistribution.length > 0 ? (
                            <>
                              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-2xl font-bold text-foreground">{coeDistribution.reduce((a, b: any) => a + b.value, 0)}</span>
                              </div>
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie data={coeDistribution} innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="value" stroke="none">
                                    {coeDistribution.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                                  </Pie>
                                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }}/>
                                </PieChart>
                              </ResponsiveContainer>
                            </>
                          ) : (<div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos</div>)}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-2 max-h-[100px] overflow-y-auto pr-1">
                          {coeDistribution.map((entry: any, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs bg-secondary/20 p-1.5 rounded-md">
                              <div className="flex items-center gap-1.5 overflow-hidden">
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                <span className="text-muted-foreground truncate" title={entry.name}>{entry.name}</span>
                              </div>
                              <span className="font-bold text-foreground ml-1">{entry.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-base font-bold text-foreground mb-2">Distribución Seniority</h3>
                        <div className="flex-1 min-h-[180px] relative">
                          {seniorityDistribution.length > 0 ? (
                            <>
                              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-2xl font-bold text-foreground">{seniorityDistribution.reduce((a, b: any) => a + b.value, 0)}</span>
                              </div>
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie data={seniorityDistribution} innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="value" stroke="none">
                                    {seniorityDistribution.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[(index + 3) % COLORS.length]} />)}
                                  </Pie>
                                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }}/>
                                </PieChart>
                              </ResponsiveContainer>
                            </>
                          ) : (<div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos</div>)}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-2 max-h-[100px] overflow-y-auto pr-1">
                          {seniorityDistribution.map((entry: any, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs bg-secondary/20 p-1.5 rounded-md">
                              <div className="flex items-center gap-1.5 overflow-hidden">
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[(idx + 3) % COLORS.length] }}></div>
                                <span className="text-muted-foreground truncate" title={entry.name}>{entry.name}</span>
                              </div>
                              <span className="font-bold text-foreground ml-1">{entry.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-base font-bold text-foreground mb-2">Distribución por Rol</h3>
                        <div className="flex-1 min-h-[180px] relative">
                          {roleDistribution.length > 0 ? (
                            <>
                              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-2xl font-bold text-foreground">{roleDistribution.reduce((a, b: any) => a + b.value, 0)}</span>
                              </div>
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie data={roleDistribution} innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="value" stroke="none">
                                    {roleDistribution.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[(index + 1) % COLORS.length]} />)}
                                  </Pie>
                                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }}/>
                                </PieChart>
                              </ResponsiveContainer>
                            </>
                          ) : (<div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos</div>)}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-2 max-h-[100px] overflow-y-auto pr-1">
                          {roleDistribution.map((entry: any, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs bg-secondary/20 p-1.5 rounded-md">
                              <div className="flex items-center gap-1.5 overflow-hidden">
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[(idx + 1) % COLORS.length] }}></div>
                                <span className="text-muted-foreground truncate" title={entry.name}>{entry.name}</span>
                              </div>
                              <span className="font-bold text-foreground ml-1">{entry.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      
                      <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col max-h-[300px]">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-blue-50/30">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-blue-700">
                            <UserPlus className="w-4 h-4" /> Detalle Nuevos Ingresos ({formatPeriodLabel(selectedPeriod)})
                          </h3>
                          <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">{nuevosIngresos.length}</span>
                        </div>
                        <div className="overflow-auto">
                          <table className="w-full text-sm text-left">
                            <tbody className="divide-y">
                              {nuevosIngresos.map((p, i) => (
                                <tr key={i} className="hover:bg-muted/30">
                                  <td className="px-6 py-3 font-semibold text-foreground">
                                    {p.nombre}
                                    {analizarObservacionIngreso(p.observacion) && (
                                      <p className="text-[10px] text-muted-foreground font-normal mt-0.5 truncate max-w-[250px]" title={p.observacion}>
                                        Obs: {p.observacion}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-6 py-3 text-muted-foreground text-xs">{p.rol}</td>
                                  <td className="px-6 py-3 text-right"><span className="px-2 py-1 bg-secondary rounded text-xs">{p.coe}</span></td>
                                </tr>
                              ))}
                              {nuevosIngresos.length === 0 && <tr><td colSpan={3} className="px-6 py-4 text-center text-muted-foreground">No hay ingresos nuevos registrados en {formatPeriodLabel(selectedPeriod)}.</td></tr>}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col max-h-[300px]">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-amber-50/30">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-amber-700">
                            <Clock4 className="w-4 h-4" /> Próximos a Ingresar (Proyectados)
                          </h3>
                          <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">{proyectadosList.length}</span>
                        </div>
                        <div className="overflow-auto">
                          <table className="w-full text-sm text-left">
                            <tbody className="divide-y">
                              {proyectadosList.map((p, i) => (
                                <tr key={i} className="hover:bg-muted/30">
                                  <td className="px-6 py-3 font-semibold text-foreground">
                                    {p.nombre || 'TBD'}
                                    {p.observacion && (
                                      <p className="text-[10px] text-muted-foreground font-normal mt-0.5 truncate max-w-[250px]" title={p.observacion}>
                                        Obs: {p.observacion}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-6 py-3 text-muted-foreground text-xs">{p.rol}</td>
                                  <td className="px-6 py-3 text-right"><span className="px-2 py-1 bg-secondary rounded text-xs text-amber-600 font-medium">Proyectado</span></td>
                                </tr>
                              ))}
                              {proyectadosList.length === 0 && <tr><td colSpan={3} className="px-6 py-4 text-center text-muted-foreground">No hay proyecciones registradas para este periodo.</td></tr>}
                            </tbody>
                          </table>
                        </div>
                      </div>

                    </div>
                  </TabsContent>

                  {/* TAB 2: MARGEN E INGRESOS */}
                  <TabsContent value="margin" className="space-y-6">
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <div className="mb-6">
                          <h3 className="text-base font-bold text-foreground">Margen por Rol</h3>
                          <p className="text-xs text-muted-foreground mt-1">Desempeño financiero de perfiles activos</p>
                        </div>
                        <div className="h-[280px]">
                          {margenPorRol.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={margenPorRol} layout="vertical" margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E2E8F0" />
                                <XAxis type="number" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} />
                                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 11}} width={90} />
                                <RechartsTooltip cursor={{fill: '#F1F5F9'}} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', padding: '12px', fontWeight: 600 }} />
                                <Bar dataKey="Margen" fill="#3B82F6" radius={[0, 4, 4, 0]} maxBarSize={24} name="Margen Promedio (%)" />
                              </BarChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos de margen</div>
                          )}
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <div className="mb-6">
                          <h3 className="text-base font-bold text-foreground">Tendencia General de Margen</h3>
                          <p className="text-xs text-muted-foreground mt-1">Evolución histórica y proyecciones</p>
                        </div>
                        <div className="h-[280px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={marginTrendData} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0"/>
                              <XAxis dataKey="periodoOriginal" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10} tickFormatter={(tick) => formatPeriodLabel(tick)} />
                              <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} />
                              <RechartsTooltip labelFormatter={(label) => formatPeriodLabel(label as string)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                              <Line type="monotone" dataKey="margenHistorico" name="GM Directo Actual (%)" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} connectNulls={false} />
                              <Line type="monotone" dataKey="margenProyectado" name="GM Directo Proyectado (%)" stroke="#F59E0B" strokeDasharray="5 5" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} connectNulls={false} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-emerald-50/30">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-emerald-700">
                            <TrendingUp className="w-4 h-4" /> Top Performers (Mejores Márgenes)
                          </h3>
                        </div>
                        <div className="overflow-auto max-h-[300px]">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider sticky top-0">
                              <tr>
                                <th className="px-6 py-3 font-semibold">Profesional</th>
                                <th className="px-6 py-3 font-semibold text-right">Margen Directo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {top10Márgenes.map((p: any, i) => (
                                <tr key={i} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-6 py-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">{getInitials(p.nombre)}</div>
                                      <div className="min-w-0">
                                        <p className="font-bold text-foreground truncate" title={p.nombre}>{p.nombre}</p>
                                        <p className="text-xs text-muted-foreground truncate">{p.rol}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-3 text-right">
                                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">{p.margen}%</span>
                                  </td>
                                </tr>
                              ))}
                              {top10Márgenes.length === 0 && (
                                <tr><td colSpan={2} className="px-6 py-8 text-center text-sm text-muted-foreground">No hay perfiles para mostrar.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                       <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-rose-50/30 gap-4">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-rose-700 whitespace-nowrap">
                            <TrendingDown className="w-4 h-4" /> Requieren Atención (Peores Márgenes)
                          </h3>
                          <select 
                            className="text-xs bg-white border border-rose-200 text-rose-700 rounded-lg px-2 py-1 outline-none font-semibold cursor-pointer shadow-sm focus:ring-2 focus:ring-rose-500/20 max-w-[130px] sm:max-w-none"
                            value={worstMarginFilter}
                            onChange={e => setWorstMarginFilter(e.target.value)}
                          >
                            <option value="top5">Top 5 (Por defecto)</option>
                            <option value="lt30">Menores a 30%</option>
                            <option value="30to40">De 30% a 40%</option>
                            <option value="40to50">De 40% a 50%</option>
                            <option value="gt50">Mayor a 50%</option>
                          </select>
                        </div>
                        <div className="overflow-auto max-h-[300px]">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider sticky top-0">
                              <tr>
                                <th className="px-6 py-3 font-semibold">Profesional</th>
                                <th className="px-6 py-3 font-semibold text-right">Margen Directo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {bottomMárgenes.map((p: any, i) => (
                                <tr key={i} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-6 py-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-xs shrink-0">{getInitials(p.nombre)}</div>
                                      <div className="min-w-0">
                                        <p className="font-bold text-foreground truncate" title={p.nombre}>{p.nombre}</p>
                                        <p className="text-xs text-muted-foreground truncate">{p.rol}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-3 text-right">
                                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-100">{p.margen}%</span>
                                  </td>
                                </tr>
                              ))}
                              {bottomMárgenes.length === 0 && (
                                <tr><td colSpan={2} className="px-6 py-10 text-center text-sm text-muted-foreground">¡Genial! No hay perfiles en este rango de margen.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  {/* TAB 3: NUEVO - TRAZABILIDAD Y LOG VISUAL */}
                  <TabsContent value="weekly" className="space-y-6">
                    
                    {/* Tarjetas Resumen de Cambios */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {summaryAlerts.map((alert, idx) => (
                        <div key={idx} className={`bg-card p-4 rounded-xl border shadow-sm flex flex-col justify-center items-center text-center ${
                          alert.type === 'added' || alert.type === 'up' ? 'border-emerald-100 bg-emerald-50/40 text-emerald-800' : 'border-rose-100 bg-rose-50/40 text-rose-800'
                        }`}>
                          <span className="text-3xl font-black mb-1">{alert.val}</span>
                          <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">{alert.title}</span>
                        </div>
                      ))}
                    </div>

                    {/* Sección 1: Gráficas de Comparación Fotográfica (Snapshot) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      
                      {/* Comparación de Ingresos */}
                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col h-[320px]">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h3 className="text-base font-bold text-foreground">Evolución de Ingresos</h3>
                            <p className="text-xs text-muted-foreground mt-1">Archivo Base vs Actual ({formatPeriodLabel(selectedPeriod)})</p>
                          </div>
                          <div className={`px-3 py-1.5 rounded-lg font-bold text-sm flex items-center gap-1 ${snapshotStats.revDelta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {snapshotStats.revDelta >= 0 ? <ArrowUpRight className="w-4 h-4"/> : <ArrowDownRight className="w-4 h-4"/>}
                            {formatCurrency(Math.abs(snapshotStats.revDelta))}
                          </div>
                        </div>
                        <div className="flex-1 min-h-0 mt-4 relative">
                           <ResponsiveContainer width="100%" height="100%">
                             <BarChart data={snapshotStats.chartDataRev} margin={{ top: 20, right: 0, bottom: 0, left: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12, fontWeight: 600}} dy={10} />
                                <YAxis hide={false} axisLine={false} tickLine={false} tick={{fill: '#94A3B8', fontSize: 11}} tickFormatter={(val) => `$${val/1000}k`} width={50} />
                                <RechartsTooltip cursor={{fill: '#F1F5F9'}} formatter={(value: any) => formatCurrency(value)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}/>
                                <Bar dataKey="Valor" radius={[6, 6, 0, 0]} maxBarSize={80}>
                                  {snapshotStats.chartDataRev.map((entry, index) => (
                                     <Cell key={`cell-${index}`} fill={index === 0 ? '#CBD5E1' : (snapshotStats.revDelta >= 0 ? '#10B981' : '#F43F5E')} />
                                  ))}
                                </Bar>
                             </BarChart>
                           </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Comparación de Margen (Actualizado a GM Directo) */}
                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col h-[320px]">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h3 className="text-base font-bold text-foreground">Evolución de GM Directo</h3>
                            <p className="text-xs text-muted-foreground mt-1">Archivo Base vs Actual ({formatPeriodLabel(selectedPeriod)})</p>
                          </div>
                          <div className={`px-3 py-1.5 rounded-lg font-bold text-sm flex items-center gap-1 ${snapshotStats.margDelta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {snapshotStats.margDelta >= 0 ? <ArrowUpRight className="w-4 h-4"/> : <ArrowDownRight className="w-4 h-4"/>}
                            {Math.abs(snapshotStats.margDelta).toFixed(1)}%
                          </div>
                        </div>
                        <div className="flex-1 min-h-0 mt-4 relative">
                           <ResponsiveContainer width="100%" height="100%">
                             <BarChart data={snapshotStats.chartDataMarg} margin={{ top: 20, right: 0, bottom: 0, left: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12, fontWeight: 600}} dy={10} />
                                <YAxis hide={false} axisLine={false} tickLine={false} tick={{fill: '#94A3B8', fontSize: 11}} tickFormatter={(val) => `${val}%`} width={40} />
                                <RechartsTooltip cursor={{fill: '#F1F5F9'}} formatter={(value: any) => `${value}%`} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}/>
                                <Bar dataKey="Valor" radius={[6, 6, 0, 0]} maxBarSize={80}>
                                  {snapshotStats.chartDataMarg.map((entry, index) => (
                                     <Cell key={`cell-${index}`} fill={index === 0 ? '#CBD5E1' : (snapshotStats.margDelta >= 0 ? '#10B981' : '#F43F5E')} />
                                  ))}
                                </Bar>
                             </BarChart>
                           </ResponsiveContainer>
                        </div>
                      </div>

                    </div>

                    {/* Sección 2: Auditoría de Cambios */}
                    <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col">
                      <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/20">
                        <div>
                          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                            <History className="w-5 h-5 text-indigo-500" /> Auditoría de Cambios Individuales
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            Compara los datos que estás viendo en pantalla frente a tu último archivo base.
                          </p>
                        </div>
                        {periodChanges.length > 0 && (
                          <button 
                            onClick={setAsBaseline}
                            className="text-xs flex items-center gap-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors px-3 py-1.5 rounded-lg border border-emerald-200 font-bold"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Establecer como Archivo Base
                          </button>
                        )}
                      </div>
                      
                      <div className="p-6">
                        {periodChanges.length === 0 ? (
                          <div className="text-center py-8">
                            <CheckCircle className="w-12 h-12 text-emerald-200 mx-auto mb-3" />
                            <p className="text-sm font-medium text-emerald-600">Este archivo está idéntico a tu última base de datos.</p>
                            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">Sube un archivo nuevo o haz clic en "Actualizar" desde Google Sheets para ver las diferencias matemáticas.</p>
                          </div>
                        ) : (
                          <div className="relative border-l-2 border-slate-100 ml-3 space-y-6">
                            {periodChanges.map((log: any, i) => (
                              <div key={log.id || i} className="relative pl-6">
                                <div className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full ring-4 ring-white ${
                                  log.type === 'added' ? 'bg-emerald-500' :
                                  log.type === 'removed' ? 'bg-rose-500' :
                                  (log.type === 'up' || log.type === 'positive') ? 'bg-blue-500' :
                                  (log.type === 'down' || log.type === 'negative') ? 'bg-amber-500' : 'bg-slate-400'
                                }`}></div>
                                
                                <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl shadow-sm">
                                  <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-1">
                                      {log.type === 'added' && <PlusCircle className="w-4 h-4 text-emerald-500" />}
                                      {log.type === 'removed' && <MinusCircle className="w-4 h-4 text-rose-500" />}
                                      {(log.type === 'up' || log.type === 'positive') && <TrendingUp className="w-4 h-4 text-blue-500" />}
                                      {(log.type === 'down' || log.type === 'negative') && <TrendingDown className="w-4 h-4 text-amber-500" />}
                                    </div>
                                  </div>
                                  <p className="text-sm font-medium text-slate-800">{log.msg}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                  </TabsContent>

                  {/* TAB 4: COSTOS NO RECONOCIDOS */}
                  <TabsContent value="nonrec" className="space-y-6">
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Gráfica de Barras: Impacto por Novedad */}
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <div className="mb-6">
                          <h3 className="text-base font-bold text-foreground">Impacto por Tipo de Novedad</h3>
                          <p className="text-xs text-muted-foreground mt-1">Costo no reconocido valorizado en USD</p>
                        </div>
                        <div className="h-[280px]">
                          {costosPorNovedad.data.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={costosPorNovedad.data} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 11}} tickFormatter={(val) => `$${val}`} />
                                <RechartsTooltip cursor={{fill: '#F1F5F9'}} formatter={(value: any) => formatCurrency(value)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                                <Bar dataKey="value" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={60} name="Costo Perdido" />
                              </BarChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin costos no reconocidos en este periodo</div>
                          )}
                        </div>
                      </div>

                      {/* Gráfica de Dona: Distribución Porcentual */}
                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-base font-bold text-foreground mb-2">Distribución de Costo</h3>
                        <p className="text-xs text-muted-foreground mb-4">Porcentaje de impacto por concepto</p>
                        <div className="flex-1 min-h-[200px] relative">
                          {costosPorNovedad.data.length > 0 ? (
                            <>
                              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-xl font-black text-foreground">{formatCompactCurrency(costosPorNovedad.totalCosto)}</span>
                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">Total</span>
                              </div>
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie 
                                    data={costosPorNovedad.data} 
                                    innerRadius={60} 
                                    outerRadius={85} 
                                    paddingAngle={2} 
                                    dataKey="value" 
                                    stroke="none"
                                  >
                                    {costosPorNovedad.data.map((entry, index) => (
                                      <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                                    ))}
                                  </Pie>
                                  <RechartsTooltip 
                                    formatter={(value: any, name: any, props: any) => [`${formatCurrency(value)} (${((value / costosPorNovedad.totalCosto) * 100).toFixed(1)}%)`, name]}
                                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                  />
                                </PieChart>
                              </ResponsiveContainer>
                            </>
                          ) : (
                            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos</div>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-4 max-h-[100px] overflow-y-auto pr-1">
                          {costosPorNovedad.data.map((entry: any, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs bg-secondary/20 p-1.5 rounded-md">
                              <div className="flex items-center gap-1.5 overflow-hidden">
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[(idx + 2) % COLORS.length] }}></div>
                                <span className="text-muted-foreground truncate" title={entry.name}>{entry.name}</span>
                              </div>
                              <span className="font-bold text-foreground ml-1">{((entry.value / costosPorNovedad.totalCosto) * 100).toFixed(1)}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Tabla Detalle Original */}
                    <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
                       <div className="px-6 py-5 border-b bg-muted/20">
                          <h3 className="text-base font-bold text-foreground">Detalle de Costos No Reconocidos</h3>
                          <p className="text-xs text-muted-foreground mt-1">Recursos consolidados con afectaciones en facturación.</p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
                              <tr>
                                <th className="px-6 py-4 font-semibold">Recurso / Rol</th>
                                <th className="px-6 py-4 font-semibold">Motivo (Tipo Novedad)</th>
                                <th className="px-6 py-4 font-semibold text-right">Costo No Reconocido</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {costosNoReconocidosConsolidados.map((p: any, i) => (
                                <tr key={i} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-6 py-4">
                                    <p className="font-bold text-foreground">{p.nombre}</p>
                                    <p className="text-xs text-muted-foreground">{p.rol}</p>
                                  </td>
                                  <td className="px-6 py-4">
                                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-700 border border-amber-100">
                                      {p.tiposAgrupados}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4 text-right font-medium text-rose-600">
                                    {formatCurrency(p.costoTotalPerdido)}
                                  </td>
                                </tr>
                              ))}
                              {costosNoReconocidosConsolidados.length === 0 && (
                                <tr><td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">No hay costos no reconocidos en este periodo.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                    </div>
                  </TabsContent>

                </Tabs>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* VISTA 2: FINANCIERA (Nuevo Lienzo P&L) */}
          {/* ======================================================= */}
          {activeView === 'financiera' && (() => {
            // Extracción de datos reales desde el archivo cargado
            const actualRev = isUsingRealData ? globalIngresos : 1290429; 
            const actualCost = isUsingRealData ? globalKpiData.reduce((acc, curr) => acc + Math.abs(Number(curr.costo) || 0), 0) : 736266;
            
            // Extracción de variables manuales del formulario
            const budgetRev = Number(finInputs.budgetRevenue) || 0;
            const budgetCost = Number(finInputs.budgetCost) || 0;
            
            // Función de cálculo de porcentajes segura
            const pct = (val: number, rev: number) => rev > 0 ? (val / rev) * 100 : 0;

            // 1. GM Directo
            const actGMDir = actualRev - actualCost;
            const actGMDirPct = pct(actGMDir, actualRev);
            
            const budGMDir = budgetRev - budgetCost;
            const budGMDirPct = pct(budGMDir, budgetRev);
            
            // 2. GM con Gestión
            const actGC = Number(finInputs.gestionCuenta) || 0;
            const actGT = Number(finInputs.gestionTransversal) || 0;
            const actGMGest = actGMDir - actGC - actGT;
            const actGMGestPct = pct(actGMGest, actualRev);

            const budGC = actGC; // Usamos el mismo input para comparar, o podrías tener otro input para "Budget GC"
            const budGT = actGT;
            const budGMGest = budGMDir - budGC - budGT;
            const budGMGestPct = pct(budGMGest, budgetRev);

            // 3. GM con Otros Costos
            const actOtros = Number(finInputs.otrosCostos) || 0;
            const actGMoOtros = actGMGest - actOtros;
            const actGMoOtrosPct = pct(actGMoOtros, actualRev);

            const budOtros = actOtros;
            const budGMoOtros = budGMGest - budOtros;
            const budGMoOtrosPct = pct(budGMoOtros, budgetRev);

            // 4. GM con OPR (Operativo)
            const actOPR = Number(finInputs.opr) || 0;
            const actGMoOPR = actGMoOtros - actOPR;
            const actGMoOPRPct = pct(actGMoOPR, actualRev);

            const budOPR = actOPR;
            const budGMoOPR = budGMoOtros - budOPR;
            const budGMoOPRPct = pct(budGMoOPR, budgetRev);

            // 5. EBITDA Operativo (En esta estructura, iguala a GM con OPR, pero lo separamos visualmente)
            const actEBITDA = actGMoOPR;
            const actEBITDAPct = actGMoOPRPct;
            const budEBITDA = budGMoOPR;
            const budEBITDAPct = budGMoOPRPct;

            const indirects = actGC + actGT + actOtros + actOPR;
            
            // Estructura de filas para la tabla
            const plData = [
              { name: '(+) Ingresos Totales (Revenue)', budget: budgetRev, actual: actualRev, format: 'currency', type: 'normal' },
              { name: '(-) Costos Directos (Facturables)', budget: budgetCost, actual: actualCost, format: 'currency', type: 'normal' },
              { name: '(=) GM Directo $', budget: budGMDir, actual: actGMDir, format: 'currency', type: 'total' },
              { name: '(=) GM Directo %', budget: budGMDirPct, actual: actGMDirPct, format: 'percent', type: 'highlight' },
              { name: '(-) Costos Gestión Cuenta', budget: budGC, actual: actGC, format: 'currency', type: 'normal' },
              { name: '(-) Costos Gestión Transversal', budget: budGT, actual: actGT, format: 'currency', type: 'normal' },
              { name: '(=) GM con Gestión $', budget: budGMGest, actual: actGMGest, format: 'currency', type: 'total' },
              { name: '(=) GM con Gestión %', budget: budGMGestPct, actual: actGMGestPct, format: 'percent', type: 'normal' },
              { name: '(-) Otros Costos', budget: budOtros, actual: actOtros, format: 'currency', type: 'normal' },
              { name: '(=) GM con Otros Costos $', budget: budGMoOtros, actual: actGMoOtros, format: 'currency', type: 'total' },
              { name: '(=) GM con Otros Costos %', budget: budGMoOtrosPct, actual: actGMoOtrosPct, format: 'percent', type: 'highlight' },
              { name: '(-) OPR', budget: budOPR, actual: actOPR, format: 'currency', type: 'normal' },
              { name: '(=) GM con OPR $', budget: budGMoOPR, actual: actGMoOPR, format: 'currency', type: 'total' },
              { name: '(=) GM con OPR %', budget: budGMoOPRPct, actual: actGMoOPRPct, format: 'percent', type: 'normal' },
              { name: 'espacio', format: 'space' },
              { name: '(=) EBITDA Operativo $', budget: budEBITDA, actual: actEBITDA, format: 'currency', type: 'ebitda' },
              { name: '(=) Margen EBITDA %', budget: budEBITDAPct, actual: actEBITDAPct, format: 'percent', type: 'ebitda' }
            ];

            const comparisonChartData = [
              { name: 'Ingresos', Presupuesto: budgetRev, Actual: actualRev },
              { name: 'Costo Directo', Presupuesto: budgetCost, Actual: actualCost },
              { name: 'EBITDA', Presupuesto: budEBITDA, Actual: actEBITDA }
            ];

            const opexData = [
              { name: 'Gestión Cuenta', value: actGC },
              { name: 'Transversal', value: actGT },
              { name: 'Otros Costos', value: actOtros },
              { name: 'OPR', value: actOPR }
            ];

            return (
              <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 pb-12">
                
                {/* Cabecera del Lienzo */}
                <div className="bg-primary/5 border border-primary/10 rounded-xl p-5 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-foreground leading-tight">Análisis de Rentabilidad (P&L)</h2>
                    <p className="text-sm text-muted-foreground mt-1">Simula escenarios de Budget vs Actual y controla el impacto del OPEX.</p>
                  </div>
                  <div className="px-4 py-2 bg-background border rounded-lg shadow-sm">
                     <span className="text-[11px] font-bold text-muted-foreground uppercase">Base "Actual" en uso:</span>
                     <span className={`ml-2 text-sm font-bold ${isUsingRealData ? 'text-emerald-600' : 'text-amber-600'}`}>
                       {isUsingRealData ? 'Sincronizada (Sheets/CSV)' : 'Datos de Prueba (Q1 Excel)'}
                     </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                  
                  {/* COLUMNA IZQUIERDA: CONTROLES / INPUTS */}
                  <div className="lg:col-span-1 space-y-6">
                    
                    <div className="bg-card p-5 rounded-xl border shadow-sm">
                      <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                        <Target className="w-4 h-4 text-blue-500" /> Presupuesto (Meta)
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Ingresos (Revenue)</label>
                          <div className="relative mt-1.5">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="number" name="budgetRevenue" value={finInputs.budgetRevenue} onChange={handleFinInputChange} className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-9 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Costo Directo</label>
                          <div className="relative mt-1.5">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="number" name="budgetCost" value={finInputs.budgetCost} onChange={handleFinInputChange} className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-9 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-card p-5 rounded-xl border shadow-sm">
                      <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-indigo-500" /> Gastos Indirectos (OPEX)
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Gestión Cuenta</label>
                          <div className="relative mt-1.5">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="number" name="gestionCuenta" value={finInputs.gestionCuenta} onChange={handleFinInputChange} className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-9 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Transversales</label>
                          <div className="relative mt-1.5">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="number" name="gestionTransversal" value={finInputs.gestionTransversal} onChange={handleFinInputChange} className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-9 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Otros Costos</label>
                          <div className="relative mt-1.5">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="number" name="otrosCostos" value={finInputs.otrosCostos} onChange={handleFinInputChange} className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-9 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">OPR</label>
                          <div className="relative mt-1.5">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input type="number" name="opr" value={finInputs.opr} onChange={handleFinInputChange} className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-9 pr-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* COLUMNA DERECHA: DASHBOARDS */}
                  <div className="lg:col-span-3 space-y-6">
                    
                    {/* Tarjetas KPI Superiores */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-card p-5 rounded-xl border shadow-sm relative overflow-hidden">
                        <div className="relative z-10">
                          <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Ingreso Real vs Meta</p>
                          <h3 className="text-2xl font-black text-foreground">{formatCurrency(actualRev)}</h3>
                          <p className={`text-sm mt-1 font-semibold ${actualRev >= budgetRev ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {actualRev >= budgetRev ? '+' : ''}{formatCurrency(actualRev - budgetRev)} vs Budget
                          </p>
                        </div>
                        <BarChart4 className="absolute -right-4 -bottom-4 w-24 h-24 text-primary/5 z-0" />
                      </div>
                      
                      <div className="bg-card p-5 rounded-xl border shadow-sm relative overflow-hidden">
                        <div className="relative z-10">
                          <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Margen Directo (GM)</p>
                          <h3 className="text-2xl font-black text-foreground">{actGMDirPct.toFixed(1)}%</h3>
                          <p className="text-sm mt-1 font-semibold text-muted-foreground">
                            Meta Esperada: {budGMDirPct.toFixed(1)}%
                          </p>
                        </div>
                        <TrendingUp className="absolute -right-4 -bottom-4 w-24 h-24 text-emerald-500/5 z-0" />
                      </div>

                      <div className="bg-card p-5 rounded-xl shadow-sm relative overflow-hidden border-indigo-100 ring-1 ring-indigo-50">
                        <div className="relative z-10">
                          <p className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider mb-1">EBITDA Operativo</p>
                          <h3 className="text-2xl font-black text-indigo-900">{formatCurrency(actEBITDA)}</h3>
                          <p className="text-sm mt-1 font-semibold text-indigo-700 bg-indigo-100/50 inline-block px-2 py-0.5 rounded">
                            Margen Neto: {actEBITDAPct.toFixed(1)}%
                          </p>
                        </div>
                        <DollarSign className="absolute -right-4 -bottom-4 w-24 h-24 text-indigo-500/5 z-0" />
                      </div>
                    </div>

                    {/* TABLA: ESTADO DE RESULTADOS (P&L) */}
                    <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
                      <div className="px-6 py-4 border-b bg-muted/20">
                        <h3 className="text-base font-bold text-foreground">Estado de Resultados (P&L)</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-muted/50 text-muted-foreground text-[11px] uppercase tracking-wider">
                            <tr>
                              <th className="px-6 py-3 font-semibold">Concepto</th>
                              <th className="px-6 py-3 font-semibold text-right">Presupuesto</th>
                              <th className="px-6 py-3 font-semibold text-right">Real (Actual)</th>
                              <th className="px-6 py-3 font-semibold text-right">Brecha ($ / %)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {plData.map((row, i) => {
                              if (row.format === 'space') {
                                return (
                                  <tr key={i} className="bg-slate-50/50">
                                    <td colSpan={4} className="h-6 border-b border-t border-slate-200"></td>
                                  </tr>
                                );
                              }

                              const isCost = row.name.includes('(-)');
                              const delta = row.actual - row.budget;
                              const isGood = isCost ? delta <= 0 : delta >= 0;

                              // Lógica de estilos por tipo
                              let rowClass = "hover:bg-muted/30 transition-colors";
                              let textClass = "text-foreground";
                              
                              if (row.type === 'total') {
                                rowClass = "bg-slate-50 font-bold";
                              } else if (row.type === 'highlight') {
                                rowClass = "bg-blue-50/60 font-bold";
                                textClass = "text-blue-900";
                              } else if (row.type === 'ebitda') {
                                rowClass = "bg-slate-800 font-black text-white hover:bg-slate-800";
                                textClass = "text-white";
                              }

                              // Formateo de valores
                              const valBudget = row.format === 'percent' ? `${row.budget?.toFixed(1)}%` : formatCurrency(row.budget);
                              const valActual = row.format === 'percent' ? `${row.actual?.toFixed(1)}%` : formatCurrency(row.actual);
                              const valDelta = row.format === 'percent' ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)}%` : `${delta > 0 && !isCost ? '+' : ''}${formatCurrency(delta)}`;

                              return (
                                <tr key={i} className={rowClass}>
                                  <td className={`px-6 py-3 ${textClass}`}>
                                    {row.name}
                                  </td>
                                  <td className={`px-6 py-3 text-right ${row.type === 'ebitda' ? 'text-slate-300' : 'text-muted-foreground'}`}>
                                    {valBudget}
                                  </td>
                                  <td className={`px-6 py-3 text-right ${row.type === 'normal' ? 'text-foreground' : textClass}`}>
                                    {valActual}
                                  </td>
                                  <td className={`px-6 py-3 text-right font-semibold ${
                                    delta === 0 ? (row.type === 'ebitda' ? 'text-slate-400' : 'text-slate-400') : 
                                    (isGood ? (row.type === 'ebitda' ? 'text-emerald-400' : 'text-emerald-600') : 
                                              (row.type === 'ebitda' ? 'text-rose-400' : 'text-rose-600'))
                                  }`}>
                                    {valDelta}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* GRÁFICAS INFERIORES */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-sm font-bold text-foreground mb-6">Comparativa de Escenarios</h3>
                        <div className="h-[250px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={comparisonChartData} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 11, fontWeight: 600}} dy={10} />
                              <YAxis axisLine={false} tickLine={false} tick={{fill: '#94A3B8', fontSize: 11}} tickFormatter={(val) => `$${val/1000}k`} />
                              <RechartsTooltip cursor={{fill: '#F1F5F9'}} formatter={(value: any) => formatCurrency(value)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                              <Bar dataKey="Presupuesto" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={40} />
                              <Bar dataKey="Actual" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-sm font-bold text-foreground mb-2">Composición OPEX</h3>
                        <div className="flex-1 min-h-[250px] relative mt-2">
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-xl font-black text-foreground">{formatCompactCurrency(indirects)}</span>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-0.5">Total Gastos</span>
                          </div>
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={opexData} innerRadius={65} outerRadius={90} paddingAngle={2} dataKey="value" stroke="none">
                                {opexData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[(index + 4) % COLORS.length]} />)}
                              </Pie>
                              <RechartsTooltip formatter={(value: any, name: any, props: any) => [`${formatCurrency(value)} (${((value / indirects) * 100).toFixed(1)}%)`, name]} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}/>
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            );
          })()}

        </main>
      </div>
    </div>
  );
}
