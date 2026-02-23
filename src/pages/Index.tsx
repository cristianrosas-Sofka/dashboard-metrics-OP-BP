import { useState } from "react";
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
import { BarChart3, Users, TrendingUp, Clock, AlertTriangle } from "lucide-react";
import React, { useState, useMemo, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  BarChart3, Users, TrendingUp, Clock, AlertTriangle, 
  DollarSign, TrendingDown, ArrowUpRight, ArrowDownRight, 
  AlertCircle, Upload, Calendar, Search, Filter, UserPlus, Clock4,
  Target, BarChart4
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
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

const formatCurrency = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(value || 0);

const getInitials = (name: string) => {
  if (!name) return 'NA';
  return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
};

// NUEVA FUNCIÓN: Extraer el rol base (elimina seniority del texto para agrupar)
const getBaseRole = (rolStr: any) => {
  if (!rolStr) return 'Sin Rol';
  // Busca y elimina palabras clave de seniority (ignorando mayúsculas/minúsculas)
  let clean = String(rolStr).replace(/\b(jr\.?|junior|ssr\.?|semi[\s-]?senior|sr\.?|senior|mid|middle)\b/gi, '');
  // Limpia guiones, paréntesis y espacios sobrantes que hayan quedado (Ej: "QA - " -> "QA")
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

// NUEVA FUNCIÓN: Formateador de Fechas a Palabras (Ej: "01/02/2026" -> "Febrero 2026")
const formatPeriodLabel = (periodo: string) => {
  if (!periodo) return 'Desconocido';
  const p = String(periodo).trim();
  const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  // Caso: DD/MM/YYYY o DD-MM-YYYY
  let match = p.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (match) {
    let m = parseInt(match[2], 10);
    let y = parseInt(match[3], 10);
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12) return `${meses[m - 1]} ${y}`;
  }

  // Caso: YYYY-MM-DD o YYYY/MM/DD
  match = p.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (match) {
    let y = parseInt(match[1], 10);
    let m = parseInt(match[2], 10);
    if (m >= 1 && m <= 12) return `${meses[m - 1]} ${y}`;
  }

  // Caso: MM/YYYY o YYYY-MM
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

  // Si no cuadra con fechas numéricas, devolver la cadena capitalizada
  return p.charAt(0).toUpperCase() + p.slice(1);
};

// ==========================================
// 2. COMPONENTE PRINCIPAL
// ==========================================

export default function Index() {
  const [appData, setAppData] = useState<any[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');
  const [selectedQuarter, setSelectedQuarter] = useState<string>('Todos');
  const [isUsingRealData, setIsUsingRealData] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados para la Barra de Filtros (Nivel de Mes)
  const [filterCoe, setFilterCoe] = useState<string>('Todos');
  const [filterRol, setFilterRol] = useState<string>('Todos');
  const [filterSeniority, setFilterSeniority] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // --- MOTOR DE LECTURA DE CSV ---
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const lines = text.split(/\r?\n/);
      if (lines.length < 2) return alert("El archivo parece estar vacío.");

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

      const keywords = ['nombre', 'rol', 'perfil', 'seniority', 'coe', 'centro', 'ingreso', 'margen', 'valor', 'tarifa', 'horas', 'tipo', 'mes', 'periodo', 'asignacion', 'asignadas', 'motivo', 'ajuste', 'observacion', 'comentario', 'nota'];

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
                } else if (cleanNum.includes(',')) cleanNum = cleanNum.replace(/,/g, '.');
                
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

      setAppData(parsedData);
      setIsUsingRealData(true);
      
      const isInvalidPeriod = (p: string) => {
        if (!p || typeof p !== 'string') return true;
        const lowerP = p.toLowerCase();
        return lowerP.includes('hora') || lowerP.includes('usd') || lowerP.includes('ctc') || lowerP.includes('hrs') || lowerP === 'mes';
      };

      const periods = [...new Set(parsedData.map(d => d.periodo))].filter(p => !isInvalidPeriod(p)).sort().reverse();
      if (periods.length > 0) setSelectedPeriod(periods[0] as string);
    };
    reader.readAsText(file);
  };

  // --- CÁLCULOS Y FILTROS MATEMÁTICOS ---
  const isInvalidPeriod = (p: string) => {
    if (!p || typeof p !== 'string') return true;
    const lowerP = p.toLowerCase();
    return lowerP.includes('hora') || lowerP.includes('usd') || lowerP.includes('ctc') || lowerP.includes('hrs') || lowerP === 'mes';
  };
  
  const periodosDisponibles = [...new Set(appData.map(d => d.periodo))].filter(p => !isInvalidPeriod(p as string)).sort().reverse() as string[];
  
  // Opciones para los filtros
  const uniqueCOEs = [...new Set(appData.map(d => d.coe).filter(Boolean))].sort();
  const uniqueRoles = [...new Set(appData.map(d => getBaseRole(d.rol)).filter(Boolean))].sort();
  const uniqueSeniorities = [...new Set(appData.map(d => d.seniority).filter(Boolean))].sort();

  // Filtrado por Período Mensual (Para el resto del dashboard)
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

  // KPIs MENSUALES
  const facturablesCurrent = currentData.filter(d => d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d));
  
  const totalIngresos = currentData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
  const totalIngresosPrev = previousData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
  const diffIngresos = totalIngresos - totalIngresosPrev;
  const diffIngresosPorcentaje = totalIngresosPrev === 0 ? 0 : (diffIngresos / totalIngresosPrev) * 100;
  
  const totalCostoNoReconocido = currentData.reduce((sum, item) => sum + calcularCostoNoReconocido(item), 0);
  
  const datosConMargenCurrent = currentData.filter(d => d.margen !== null && typeof d.margen === 'number' && !isNaN(d.margen));
  const margenPromedio = datosConMargenCurrent.length > 0 ? datosConMargenCurrent.reduce((sum, d) => sum + d.margen, 0) / datosConMargenCurrent.length : 0;
  
  const datosConMargenPrev = previousData.filter(d => d.margen !== null && typeof d.margen === 'number' && !isNaN(d.margen));
  const margenPromedioPrev = datosConMargenPrev.length > 0 ? datosConMargenPrev.reduce((sum, d) => sum + d.margen, 0) / datosConMargenPrev.length : 0;
  const diffMargen = margenPromedio - margenPromedioPrev;

  const headcountTotal = new Set(facturablesCurrent.map(d => d.nombre)).size;

  // --- CÁLCULOS GLOBALES (YTD / TRIMESTRALES) PARA LOS NUEVOS KPIs ---
  const globalKpiData = useMemo(() => {
    let data = appData.filter(d => !isInvalidPeriod(d.periodo));
    
    // Solo Facturables para la vista global
    data = data.filter(d => 
      d.tipoAsignacion && 
      d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && 
      esPersonaValidaParaHeadcount(d)
    );

    if (selectedQuarter === 'Todos') return data;
    return data.filter(d => getQuarter(d.periodo) === selectedQuarter);
  }, [appData, selectedQuarter]);

  const globalIngresos = globalKpiData.reduce((sum, item) => sum + (Number(item.ingresos) || 0), 0);
  const globalCostoNoReconocido = globalKpiData.reduce((sum, item) => sum + calcularCostoNoReconocido(item), 0);
  
  const datosConMargenGlobal = globalKpiData.filter(d => d.margen !== null && typeof d.margen === 'number' && !isNaN(d.margen));
  const globalMargenPromedio = datosConMargenGlobal.length > 0 
    ? datosConMargenGlobal.reduce((sum, d) => sum + d.margen, 0) / datosConMargenGlobal.length 
    : 0;

  // Identificador autónomo del mes actual real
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
  // GRÁFICAS Y CONSOLIDACIÓN PESTAÑA 1 (ESTADO DEL PERSONAL)
  // =========================================================

  // Histórico de Evolución (Línea)
  const historyData = useMemo(() => {
    const history: any = {};
    appData.forEach(d => {
      if(isInvalidPeriod(d.periodo)) return;
      if (filterCoe !== 'Todos' && d.coe !== filterCoe) return;
      if (filterRol !== 'Todos' && d.rol !== filterRol) return;
      if (filterSeniority !== 'Todos' && d.seniority !== filterSeniority) return;

      if(d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d)) {
        if(!history[d.periodo]) history[d.periodo] = new Set();
        history[d.periodo].add(d.nombre);
      }
    });
    return Object.keys(history).map(key => ({
      periodo: key, perfiles: history[key].size
    })).sort((a, b) => a.periodo.localeCompare(b.periodo));
  }, [appData, filterCoe, filterRol, filterSeniority]);

  // Histórico de Nuevos Ingresos (Barras)
  const newHiresHistoryData = useMemo(() => {
    const history: any[] = [];
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => a.localeCompare(b));
    let previousNames = new Set<string>();

    sortedPeriods.forEach(period => {
      if(isInvalidPeriod(period)) return;

      // Obtener datos del mes evaluado y filtrarlo por condiciones
      const periodData = appData.filter(d => d.periodo === period && d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d));
      const filteredPeriodData = periodData.filter(d => {
        if (filterCoe !== 'Todos' && d.coe !== filterCoe) return false;
        if (filterRol !== 'Todos' && d.rol !== filterRol) return false;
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

  // Donas (COE, Seniority y la nueva de ROL)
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


  // Gráficas Pestaña 2
  const margenPorRol = useMemo(() => {
    const roles: any = {};
    const facturablesConMargen = facturablesCurrent.filter(d => d.margen !== null && typeof d.margen === 'number' && !isNaN(d.margen));
    facturablesConMargen.forEach(d => {
      const baseRol = getBaseRole(d.rol);
      if (!roles[baseRol]) roles[baseRol] = { sum: 0, count: 0 };
      roles[baseRol].sum += d.margen;
      roles[baseRol].count += 1;
    });
    return Object.keys(roles).map(key => ({ name: key, Margen: Math.round(roles[key].sum / roles[key].count) }));
  }, [facturablesCurrent]);

  const personasOperativas = currentData.filter(d => d.margen !== null && !isNaN(d.margen) && !tieneMotivoAjuste(d.motivoAjuste));
  
  const consolidatePeople = (data: any[]) => {
    const map: any = {};
    data.forEach(d => {
      if(!map[d.nombre]) map[d.nombre] = {...d};
      else map[d.nombre].ingresos += (d.ingresos || 0);
    });
    return Object.values(map);
  };
  
  const personasConsolidadas = consolidatePeople(personasOperativas);
  const top5Márgenes = [...personasConsolidadas].sort((a, b) => b.margen - a.margen).slice(0, 5);
  const bottom5Márgenes = [...personasConsolidadas].sort((a, b) => a.margen - b.margen).slice(0, 5);

  // --- CONSOLIDACIÓN PARA TABLAS (Evitar personas duplicadas por mes) ---
  const uniqueFacturablesCurrent = Array.from(new Map(facturablesCurrent.map(item => [item.nombre, item])).values());
  const facturablesPrevListNames = new Set(previousDataRaw.filter(d => d.tipoAsignacion && d.tipoAsignacion.toString().toUpperCase().includes('FACTURABLE') && esPersonaValidaParaHeadcount(d)).map(p => p.nombre));
  
  const nuevosIngresos = uniqueFacturablesCurrent.filter(c => {
    if (analizarObservacionIngreso(c.observacion)) return true;
    if (previousDataRaw.length === 0) return false;
    return !facturablesPrevListNames.has(c.nombre);
  });

  const proyectadosList = Array.from(new Map(currentData.filter(isProyectado).map(item => [item.nombre, item])).values());

  // Consolidar los Costos no reconocidos (Agrupando a la misma persona si tiene varios registros)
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

  // Insights Pestaña 3 (Mapeando sobre los consolidados)
  const insights = useMemo(() => {
    if (!previousPeriod) return [{ type: 'info', text: 'Esperando más datos históricos para generar comparativas.' }];
    const arr: any[] = [];
    costosNoReconocidosConsolidados.forEach((n: any) => {
      arr.push({ type: 'negative', text: `Impacto en ingresos de ${n.nombre} por ${n.tiposAgrupados} (${formatCurrency(n.costoTotalPerdido)} no reconocidos).` });
    });
    if (arr.length === 0) arr.push({ type: 'positive', text: `Operación estable: sin novedades fuertes de no reconocimiento este periodo.` });
    return arr;
  }, [costosNoReconocidosConsolidados, previousPeriod]);

  // Mini-Componentes para tarjetas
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
    <div className="min-h-screen bg-background">
      
      {/* Header Fijo */}
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-20">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <BarChart3 className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Panel de Métricas</h1>
              <p className="text-xs text-muted-foreground">Seguimiento Financiero y Operativo</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <input type="file" accept=".csv" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg text-sm font-semibold transition-colors shadow-sm"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">Cargar CSV</span>
            </button>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              Admin
            </span>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-7xl space-y-6 p-6">
        
        {!isUsingRealData && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex items-center gap-3 text-amber-800">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <div className="text-sm">
              <span className="font-bold">Modo de espera:</span> Haz clic en "Cargar CSV" para visualizar las métricas reales.
            </div>
          </div>
        )}

        {/* NUEVO PANEL: ACUMULADO GLOBAL (YTD) */}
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
              <div className="flex items-center gap-2 bg-background border border-primary/20 px-3 py-1.5 rounded-lg shadow-sm">
                <Filter className="w-4 h-4 text-primary" />
                <select 
                  className="bg-transparent text-sm font-semibold outline-none cursor-pointer border-none focus:ring-0 text-foreground"
                  value={selectedQuarter}
                  onChange={(e) => setSelectedQuarter(e.target.value)}
                >
                  <option value="Todos">Todos los Periodos (Q)</option>
                  <option value="Q1">Q1 (Ene - Mar)</option>
                  <option value="Q2">Q2 (Abr - Jun)</option>
                  <option value="Q3">Q3 (Jul - Sep)</option>
                  <option value="Q4">Q4 (Oct - Dic)</option>
                </select>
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
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Margen Promedio</p>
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

        {/* ENCABEZADO Y FILTRO PARA OPERACIÓN MENSUAL */}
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

        {/* Tarjetas KPI MENSUALES */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <CustomKpiCard 
              title="Valor Real USD (Mensual)" value={formatCurrency(totalIngresos)} icon={DollarSign}
              trend={`${Math.abs(diffIngresosPorcentaje).toFixed(1)}%`} trendType={diffIngresos >= 0 ? 'up' : 'down'} trendText={`vs ${previousPeriod ? formatPeriodLabel(previousPeriod) : 'mes anterior'}`}
            />
            <CustomKpiCard 
              title="Margen Promedio (Mensual)" value={`${margenPromedio.toFixed(1)}%`} icon={TrendingUp}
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

        {/* BARRA DE FILTROS (FilterBar - Para análisis mensual/Pestañas) */}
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

        {/* SISTEMA DE PESTAÑAS */}
        <Tabs defaultValue="people" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1">
            <TabsTrigger value="people" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Estado del Personal</span>
              <span className="sm:hidden">Personal</span>
            </TabsTrigger>
            <TabsTrigger value="margin" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <TrendingUp className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Margen e Ingresos</span>
              <span className="sm:hidden">Margen</span>
            </TabsTrigger>
            <TabsTrigger value="weekly" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Análisis Semanal</span>
              <span className="sm:hidden">Semanal</span>
            </TabsTrigger>
            <TabsTrigger value="nonrec" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Costos No Reconocidos</span>
              <span className="sm:hidden">No Rec.</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: ESTADO DEL PERSONAL */}
          <TabsContent value="people" className="space-y-6">
            
            {/* BLOQUE 1: TENDENCIAS (Line Chart + Bar Chart) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Evolución Headcount (Más espacio visual) */}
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

              {/* Nuevos Ingresos por Mes (Nuevo BarChart) */}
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

            {/* BLOQUE 2: DISTRIBUCIONES (Las 3 Donas) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Distribución COE */}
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

              {/* Distribución Seniority */}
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

              {/* Nueva Dona: Distribución por Rol */}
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

            {/* BLOQUE 3: LISTADOS (Nuevos Ingresos y Proyectados) */}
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
                          <td className="px-6 py-3 font-semibold text-foreground">{p.nombre || 'TBD'}</td>
                          <td className="px-6 py-3 text-muted-foreground text-xs">{p.rol}</td>
                          <td className="px-6 py-3 text-right"><span className="px-2 py-1 bg-secondary rounded text-xs text-amber-600 font-medium">Proyectado</span></td>
                        </tr>
                      ))}
                      {proyectadosList.length === 0 && <tr><td colSpan={3} className="px-6 py-4 text-center text-muted-foreground">No hay proyecciones registradas.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </TabsContent>

          {/* TAB 2: MARGEN E INGRESOS */}
          <TabsContent value="margin" className="space-y-6">
            <div className="bg-card p-6 rounded-xl border shadow-sm">
              <h3 className="text-base font-bold text-foreground mb-6">Margen por Rol (Facturables)</h3>
              <div className="h-[280px]">
                {margenPorRol.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={margenPorRol} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} />
                      <RechartsTooltip cursor={{fill: '#F1F5F9'}} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', padding: '12px', fontWeight: 600 }} />
                      <Bar dataKey="Margen" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos de margen</div>
                )}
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
                        <th className="px-6 py-3 font-semibold text-right">Margen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {top5Márgenes.map((p, i) => (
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
                    </tbody>
                  </table>
                </div>
              </div>

               <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b flex items-center justify-between bg-rose-50/30">
                  <h3 className="text-sm font-bold flex items-center gap-2 text-rose-700">
                    <TrendingDown className="w-4 h-4" /> Requieren Atención (Peores Márgenes)
                  </h3>
                </div>
                <div className="overflow-auto max-h-[300px]">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider sticky top-0">
                      <tr>
                        <th className="px-6 py-3 font-semibold">Profesional</th>
                        <th className="px-6 py-3 font-semibold text-right">Margen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {bottom5Márgenes.map((p, i) => (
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
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* TAB 3: CAMBIOS SEMANALES E INSIGHTS */}
          <TabsContent value="weekly">
            <div className="bg-card p-6 rounded-xl border shadow-sm">
              <h3 className="text-base font-bold text-foreground mb-4 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-primary" /> Motor de Variaciones (Insights)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {insights.map((insight: any, idx) => (
                  <div key={idx} className={`flex items-start gap-3 p-4 rounded-xl border ${
                    insight.type === 'positive' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' :
                    insight.type === 'negative' ? 'bg-rose-50 border-rose-100 text-rose-800' :
                    'bg-slate-50 border-slate-200 text-slate-700'
                  }`}>
                    {insight.type === 'positive' && <ArrowUpRight className="w-5 h-5 mt-0.5 shrink-0" />}
                    {insight.type === 'negative' && <ArrowDownRight className="w-5 h-5 mt-0.5 shrink-0" />}
                    {insight.type === 'info' && <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-slate-400" />}
                    <span className="text-sm font-medium leading-relaxed">{insight.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* TAB 4: COSTOS NO RECONOCIDOS */}
          <TabsContent value="nonrec">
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
                        <th className="px-6 py-4 font-semibold text-right">Tarifa Perdida</th>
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
      </main>
    </div>
  );
}
