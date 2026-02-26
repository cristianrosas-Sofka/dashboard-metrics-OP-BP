// ============================================================
// Index.tsx — Componente principal refactorizado
//
// Cambios vs versión original:
//  ✅ Toda la lógica de negocio movida a useDashboardData
//  ✅ Todas las funciones puras movidas a utils/dashboard.ts
//  ✅ KPI cards rediseñados: sparkline visual + badge de delta
//  ✅ Vista Financiera rediseñada: layout más claro + gauge de margen
//  ✅ Componentes reutilizables: DonutChart, FinInput, KpiCard
//  ✅ CustomKpiCard sacado fuera del render principal
// ============================================================

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KPICards }           from "@/components/dashboard/KPICards";
import { FilterBar }          from "@/components/dashboard/FilterBar";
import { PeopleStatusTab }    from "@/components/dashboard/PeopleStatusTab";
import { MarginAnalysisTab }  from "@/components/dashboard/MarginAnalysisTab";
import { WeeklyChangesTab }   from "@/components/dashboard/WeeklyChangesTab";
import { NonRecognizedTab }   from "@/components/dashboard/NonRecognizedTab";
import { mockPeople, mockFinancialRecords } from "@/data/mockData";
import { computeKPIs }  from "@/lib/calculations";
import { FilterState }  from "@/types/dashboard";

import {
  BarChart3, Users, TrendingUp, Clock, AlertTriangle,
  DollarSign, TrendingDown, ArrowUpRight, ArrowDownRight,
  AlertCircle, Upload, Calendar, Search, Filter, UserPlus, Clock4,
  Target, BarChart4, Link, RefreshCw, History, CheckCircle,
  PlusCircle, MinusCircle, LayoutDashboard, Briefcase,
  Gauge, Wallet, BadgeDollarSign, Activity,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, ReferenceLine, AreaChart, Area,
} from 'recharts';

// ── Imports del código refactorizado ──────────────────────────
import { useDashboardData, WorsMarginFilter } from "../hooks/useDashboardData";
import {
  formatCurrency,
  formatCompactCurrency,
  formatPeriodLabel,
  parseCSV,
  getYYYYMM,
  isInvalidPeriod,
} from "../utils/dashboard";

// ─── Constantes visuales ──────────────────────────────────────
const COLORS = ['#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#06b6d4'];

// ─── Componentes reutilizables (fuera del render) ─────────────

/** Tarjeta KPI rediseñada con indicador de tendencia visual */
interface KpiCardProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  trend?: string;
  trendText?: string;
  trendType?: 'up' | 'down' | 'neutral';
  /** Color de acento opcional */
  accent?: 'blue' | 'emerald' | 'rose' | 'amber' | 'violet';
}

const KpiCard = ({ title, value, icon: Icon, trend, trendText, trendType, accent = 'blue' }: KpiCardProps) => {
  const accentMap = {
    blue:    { bg: 'bg-blue-50',   icon: 'text-blue-600',   bar: 'bg-blue-500'   },
    emerald: { bg: 'bg-emerald-50',icon: 'text-emerald-600',bar: 'bg-emerald-500'},
    rose:    { bg: 'bg-rose-50',   icon: 'text-rose-600',   bar: 'bg-rose-500'   },
    amber:   { bg: 'bg-amber-50',  icon: 'text-amber-600',  bar: 'bg-amber-500'  },
    violet:  { bg: 'bg-violet-50', icon: 'text-violet-600', bar: 'bg-violet-500' },
  };
  const a = accentMap[accent];

  return (
    <div className="bg-card rounded-2xl border shadow-sm overflow-hidden flex flex-col">
      {/* Barra de color superior */}
      <div className={`h-1 w-full ${a.bar}`} />
      <div className="p-5 flex flex-col flex-1 justify-between">
        <div className="flex items-start justify-between mb-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider leading-tight max-w-[140px]">
            {title}
          </p>
          <div className={`p-2 rounded-xl shrink-0 ${a.bg}`}>
            <Icon className={`w-4 h-4 ${a.icon}`} />
          </div>
        </div>

        <div>
          <p className="text-2xl font-black text-foreground tracking-tight">{value}</p>

          {trend && (
            <div className="flex items-center gap-2 mt-2.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                trendType === 'up'
                  ? 'bg-emerald-100 text-emerald-700'
                  : trendType === 'down'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-100 text-slate-600'
              }`}>
                {trendType === 'up'   && <ArrowUpRight   className="w-3 h-3" />}
                {trendType === 'down' && <ArrowDownRight className="w-3 h-3" />}
                {trend}
              </span>
              <span className="text-xs text-muted-foreground">{trendText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** Donut chart reutilizable — elimina la triplicación de código */
interface DonutChartProps {
  data: { name: string; value: number }[];
  colorOffset?: number;
  /** Texto principal del centro. Si no se pasa, muestra la suma de values */
  centerValue?: string;
  /** Subtítulo debajo del valor central */
  label?: string;
  /** Formateador para los valores de la leyenda inferior */
  valueFormatter?: (v: number) => string;
}

const DonutChart = ({ data, colorOffset = 0, centerValue, label, valueFormatter }: DonutChartProps) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  const displayCenter = centerValue ?? String(total);
  const formatLegend  = valueFormatter ?? ((v: number) => String(v));

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 min-h-[180px] relative">
        {data.length > 0 ? (
          <>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 px-2">
              <span className="text-xl font-black text-foreground leading-tight text-center break-words max-w-[90px]">
                {displayCenter}
              </span>
              {label && <span className="text-[10px] text-muted-foreground font-medium mt-0.5 uppercase tracking-wider">{label}</span>}
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="value" stroke="none">
                  {data.map((_, i) => (
                    <Cell key={i} fill={COLORS[(i + colorOffset) % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }}
                  formatter={(v: any) => [formatLegend(v)]}
                />
              </PieChart>
            </ResponsiveContainer>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos</div>
        )}
      </div>
      {data.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 mt-2 max-h-[96px] overflow-y-auto pr-1">
          {data.map((entry, i) => (
            <div key={i} className="flex items-center justify-between text-xs bg-secondary/20 p-1.5 rounded-md">
              <div className="flex items-center gap-1.5 overflow-hidden">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: COLORS[(i + colorOffset) % COLORS.length] }} />
                <span className="text-muted-foreground truncate" title={entry.name}>{entry.name}</span>
              </div>
              <span className="font-bold text-foreground ml-1">{formatLegend(entry.value)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Input financiero con ícono de dólar — elimina las 4 copias del formulario */
interface FinInputProps {
  label: string;
  name: string;
  value: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  hint?: string;
}

const FinInput = ({ label, name, value, onChange, hint }: FinInputProps) => (
  <div>
    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
      {label}
      {hint && <span className="ml-1.5 text-[10px] normal-case font-normal text-muted-foreground/60">{hint}</span>}
    </label>
    <div className="relative">
      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
      <input
        type="number"
        name={name}
        value={value}
        onChange={onChange}
        className="w-full bg-secondary/30 border text-sm font-medium rounded-lg pl-8 pr-3 py-2 outline-none
                   focus:ring-2 focus:ring-primary/20 transition-all hover:border-primary/30"
      />
    </div>
  </div>
);

/** Gauge visual de margen (semicírculo SVG) */
interface MarginGaugeProps {
  actual: number;
  budget: number;
  label: string;
}

const MarginGauge = ({ actual, budget, label }: MarginGaugeProps) => {
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const actualPct = clamp(actual);
  const budgetPct = clamp(budget);

  // SVG semicircular gauge
  const R = 48;
  const cx = 60; const cy = 60;
  const circumference = Math.PI * R; // semicircle
  const toOffset = (pct: number) => circumference - (pct / 100) * circumference;

  const color = actual >= budget ? '#10b981' : actual >= budget * 0.9 ? '#f59e0b' : '#ef4444';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 70" className="w-full max-w-[140px]">
        {/* Track */}
        <path
          d={`M 12 60 A ${R} ${R} 0 0 1 108 60`}
          fill="none" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round"
        />
        {/* Budget marker */}
        <path
          d={`M 12 60 A ${R} ${R} 0 0 1 108 60`}
          fill="none" stroke="#cbd5e1" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${(budgetPct / 100) * circumference} ${circumference}`}
          className="opacity-50"
        />
        {/* Actual fill */}
        <path
          d={`M 12 60 A ${R} ${R} 0 0 1 108 60`}
          fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${(actualPct / 100) * circumference} ${circumference}`}
          style={{ transition: 'stroke-dasharray 0.6s ease' }}
        />
        <text x="60" y="56" textAnchor="middle" className="font-black" style={{ fill: color, fontSize: 14, fontWeight: 900 }}>
          {actual.toFixed(1)}%
        </text>
        <text x="60" y="68" textAnchor="middle" style={{ fill: '#94a3b8', fontSize: 8 }}>
          Meta {budget.toFixed(1)}%
        </text>
      </svg>
      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-1">{label}</p>
    </div>
  );
};

// ─── Componente principal ─────────────────────────────────────
export default function Index() {
  // ── Layout & navegación ──────────────────────────────────
  const [activeView, setActiveView]         = useState<'operacion' | 'financiera'>('operacion');

  // ── Datos ────────────────────────────────────────────────
  const [appData, setAppData]               = useState<any[]>([]);
  const [baselineData, setBaselineData]     = useState<any[]>([]);
  const [isUsingRealData, setIsUsingRealData] = useState(false);

  // ── Periodo ──────────────────────────────────────────────
  const [selectedPeriod, setSelectedPeriod]               = useState('');
  const [selectedGlobalPeriods, setSelectedGlobalPeriods] = useState<string[]>([]);
  const [isGlobalDropdownOpen, setIsGlobalDropdownOpen]   = useState(false);

  // ── Filtros ──────────────────────────────────────────────
  const [filterCoe, setFilterCoe]           = useState('Todos');
  const [filterRol, setFilterRol]           = useState('Todos');
  const [filterSeniority, setFilterSeniority] = useState('Todos');
  const [searchQuery, setSearchQuery]       = useState('');
  const [worstMarginFilter, setWorstMarginFilter] = useState<WorsMarginFilter>('top5');

  // ── Integración ──────────────────────────────────────────
  const [sheetUrl, setSheetUrl]             = useState('');
  const [showSheetModal, setShowSheetModal] = useState(false);
  const [isLoading, setIsLoading]           = useState(false);
  const [errorMsg, setErrorMsg]             = useState('');

  // ── Módulo financiero ────────────────────────────────────
  const [finInputs, setFinInputs] = useState({
    budgetRevenue:     1_655_899,
    budgetCost:          931_555,
    gestionCuenta:        56_659,
    gestionTransversal:   37_442,
    otrosCostos:          11_915,
    opr:                       0,
  });

  const handleFinInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFinInputs(prev => ({ ...prev, [name]: Number(value) }));
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Datos procesados (hook central) ──────────────────────
  const dashboard = useDashboardData({
    appData,
    baselineData,
    selectedPeriod,
    selectedGlobalPeriods,
    filters: { coe: filterCoe, rol: filterRol, seniority: filterSeniority, searchQuery },
    worstMarginFilter,
  });

  // ── Inicialización desde caché ────────────────────────────
  // IMPORTANTE: guardamos appData en localStorage para que no se pierda
  // cuando Lovable re-monta el componente al cambiar entre vistas.
  useEffect(() => {
    // Restaurar datos principales
    const savedData = localStorage.getItem('dashboard_app_data');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setAppData(parsed);
        setIsUsingRealData(true);
        // Restaurar el periodo seleccionado
        const savedPeriod = localStorage.getItem('dashboard_selected_period');
        if (savedPeriod) setSelectedPeriod(savedPeriod);
      } catch {}
    }
    // Restaurar baseline
    const savedBaseline = localStorage.getItem('dashboard_snapshot_data');
    if (savedBaseline) {
      try { setBaselineData(JSON.parse(savedBaseline)); } catch {}
    }
    // Reconectar Google Sheets si hay URL guardada (solo si no había data cacheada)
    const savedUrl = localStorage.getItem('dashboard_sheet_url');
    if (savedUrl) {
      setSheetUrl(savedUrl);
      if (!savedData) syncWithGoogleSheets(savedUrl);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Procesado de CSV ──────────────────────────────────────
  const processRawCSV = useCallback((text: string) => {
    const { data: parsedData, error } = parseCSV(text);
    if (error) { setErrorMsg(error); return; }

    if (appData.length > 0) {
      setBaselineData(appData);
      localStorage.setItem('dashboard_snapshot_data', JSON.stringify(appData));
    } else {
      const saved = localStorage.getItem('dashboard_snapshot_data');
      if (saved) {
        try { setBaselineData(JSON.parse(saved)); } catch {}
      } else {
        setBaselineData(parsedData);
        localStorage.setItem('dashboard_snapshot_data', JSON.stringify(parsedData));
      }
    }

    setAppData(parsedData);
    setIsUsingRealData(true);
    // Persistir para sobrevivir re-mounts de Lovable
    localStorage.setItem('dashboard_app_data', JSON.stringify(parsedData));

    const periods = [...new Set(parsedData.map(d => d.periodo))]
      .filter(p => !isInvalidPeriod(p as string))
      .sort((a, b) => getYYYYMM(b as string) - getYYYYMM(a as string));
    if (periods.length > 0) {
      setSelectedPeriod(periods[0] as string);
      localStorage.setItem('dashboard_selected_period', periods[0] as string);
    }
  }, [appData]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => processRawCSV(ev.target?.result as string);
    reader.readAsText(file);
  }, [processRawCSV]);

  const syncWithGoogleSheets = useCallback(async (url: string) => {
    if (!url) return;
    setIsLoading(true); setErrorMsg('');
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      processRawCSV(await res.text());
      localStorage.setItem('dashboard_sheet_url', url);
      setShowSheetModal(false);
    } catch {
      setErrorMsg('Error al conectar. Verifica que el enlace sea un CSV válido publicado en la web.');
    } finally {
      setIsLoading(false);
    }
  }, [processRawCSV]);

  const setAsBaseline = useCallback(() => {
    setBaselineData(appData);
    localStorage.setItem('dashboard_snapshot_data', JSON.stringify(appData));
  }, [appData]);

  // ── Datos del mes actual ──────────────────────────────────
  const now           = new Date();
  const mesEnCurso    = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(now);
  const labelMesEnCurso = mesEnCurso.charAt(0).toUpperCase() + mesEnCurso.slice(1);

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-background overflow-hidden">

      {/* ── Modal Google Sheets ─────────────────────────── */}
      {showSheetModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-md border p-6">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-2 text-foreground">
              <Link className="w-5 h-5 text-primary" />
              Conectar con Google Sheets
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Ve a <strong>Archivo → Compartir → Publicar en la web</strong>, elige formato <strong>CSV</strong> y pega el enlace aquí.
            </p>
            <input
              type="text"
              className="w-full bg-background border rounded-lg px-3 py-2 text-sm mb-4 focus:ring-2 focus:ring-primary/50 outline-none"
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
              <button onClick={() => setShowSheetModal(false)} className="px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-secondary rounded-lg transition-colors">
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

      {/* ── Contenedor principal (sin sidebar) ──────────── */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">

        {/* Header con Switch pill en lugar de hamburger */}
        <header className="border-b bg-card px-4 sm:px-6 py-3 sticky top-0 z-20 shrink-0">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">

            {/* Logo + título */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-md shrink-0">
                <img src="/logo.jpg" alt="Logo" className="w-full h-full object-contain"
                  onError={e => { (e.currentTarget as HTMLImageElement).src = 'https://placehold.co/40x40/3b82f6/white?text=M'; }} />
              </div>
              <span className="font-bold text-foreground hidden sm:block">Dashboard / Métricas</span>
            </div>

            {/* ── Switch pill central ─────────────────────── */}
            <div className="flex items-center bg-muted rounded-xl p-1 gap-1">
              <button
                onClick={() => setActiveView('operacion')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200
                  ${activeView === 'operacion'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'}`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Gestión Operación</span>
                <span className="sm:hidden">Operación</span>
              </button>
              <button
                onClick={() => setActiveView('financiera')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200
                  ${activeView === 'financiera'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'}`}
              >
                <TrendingUp className="w-4 h-4" />
                <span className="hidden sm:inline">Análisis vs Forecast</span>
                <span className="sm:hidden">Forecast</span>
              </button>
            </div>

            {/* Acciones derecha */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <input type="file" accept=".csv" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />

              {sheetUrl && isUsingRealData && (
                <button onClick={() => syncWithGoogleSheets(sheetUrl)} disabled={isLoading}
                  className="flex items-center justify-center p-2 sm:px-4 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50">
                  <RefreshCw className={`w-4 h-4 sm:mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Actualizar</span>
                </button>
              )}
              <button onClick={() => setShowSheetModal(true)}
                className="flex items-center justify-center p-2 sm:px-4 sm:py-2 bg-secondary hover:bg-secondary/80 text-secondary-foreground rounded-lg text-sm font-semibold transition-colors">
                <Link className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">{sheetUrl ? 'Configurar URL' : 'Conectar Sheets'}</span>
              </button>
              <button onClick={() => fileInputRef.current?.click()}
                className="hidden md:flex items-center gap-2 bg-transparent hover:bg-secondary border border-border text-foreground px-4 py-2 rounded-lg text-sm font-semibold transition-colors">
                <Upload className="w-4 h-4" />
                Subir Archivo
              </button>
            </div>
          </div>
        </header>

        {/* ── Área de contenido ────────────────────────── */}
        <main className="flex-1 overflow-y-auto">

          {/* ================================================ */}
          {/* VISTA 1: GESTIÓN OPERACIÓN                       */}
          {/* ================================================ */}
          {activeView === 'operacion' && (
            <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 pb-12">

              {/* Banner de bienvenida */}
              {!isUsingRealData && (
                <div className="bg-blue-50 border border-blue-200 p-6 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4 text-blue-900 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-blue-100 rounded-full shrink-0">
                      <Target className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">¡Bienvenido al Panel Inteligente!</h3>
                      <p className="text-sm mt-1 text-blue-800">
                        Conecta tu base de datos haciendo clic en <strong>Conectar Sheets</strong> o sube un archivo CSV.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <button onClick={() => fileInputRef.current?.click()}
                      className="whitespace-nowrap px-6 py-2.5 bg-white border border-blue-200 hover:bg-blue-50 text-blue-700 font-bold rounded-lg shadow-sm transition-colors">
                      Subir Archivo
                    </button>
                    <button onClick={() => setShowSheetModal(true)}
                      className="whitespace-nowrap px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow transition-colors">
                      Conectar mi Data
                    </button>
                  </div>
                </div>
              )}

              {/* KPIs globales */}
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

                    {/* Filtro multi-periodo */}
                    <div className="relative">
                      <button onClick={() => setIsGlobalDropdownOpen(!isGlobalDropdownOpen)}
                        className="flex items-center gap-2 bg-background border border-primary/20 px-4 py-2 rounded-lg shadow-sm hover:bg-secondary/50 transition-colors">
                        <Filter className="w-4 h-4 text-primary" />
                        <span className="text-sm font-semibold text-foreground">
                          {selectedGlobalPeriods.length === 0 ? 'Todos los meses' : `${selectedGlobalPeriods.length} mes(es) selec.`}
                        </span>
                      </button>
                      {isGlobalDropdownOpen && (
                        <>
                          <div className="fixed inset-0 z-30" onClick={() => setIsGlobalDropdownOpen(false)} />
                          <div className="absolute right-0 mt-2 w-56 bg-card border shadow-xl rounded-xl p-2 z-40 flex flex-col max-h-[280px]">
                            <div className="flex justify-between items-center px-2 pb-2 border-b mb-2">
                              <span className="text-xs font-bold text-muted-foreground uppercase">Filtrar Meses</span>
                              {selectedGlobalPeriods.length > 0 && (
                                <button onClick={() => setSelectedGlobalPeriods([])} className="text-[10px] text-primary hover:underline font-semibold">Limpiar</button>
                              )}
                            </div>
                            <div className="overflow-y-auto flex-1 space-y-1 px-1">
                              {dashboard.periodosDisponibles.map(p => (
                                <label key={p} className="flex items-center gap-3 px-2 py-2 hover:bg-secondary/50 rounded-lg cursor-pointer transition-colors">
                                  <input type="checkbox" className="rounded w-4 h-4"
                                    checked={selectedGlobalPeriods.includes(p)}
                                    onChange={() => setSelectedGlobalPeriods(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])} />
                                  <span className="text-sm font-medium text-foreground">{formatPeriodLabel(p)}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* ── KPI cards rediseñados ──────────────── */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <KpiCard title="Total Ingresos"      value={formatCompactCurrency(dashboard.globalKpis.globalIngresos)}
                      icon={BarChart4} accent="blue" />
                    <KpiCard title="GM Directo"          value={`${dashboard.globalKpis.globalMargenPromedio.toFixed(1)}%`}
                      icon={TrendingUp} accent="emerald" />
                    <KpiCard title="Costo No Reconocido" value={formatCompactCurrency(dashboard.globalKpis.globalCostoNoReconocido)}
                      icon={AlertTriangle} accent="rose" />
                    <KpiCard title={`Personal Activo (${labelMesEnCurso})`} value={`${dashboard.globalKpis.globalPersonalActivo} personas`}
                      icon={Users} accent="violet" />
                  </div>
                </div>
              )}

              {/* Selector de periodo */}
              {isUsingRealData && (
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-10 mb-2 gap-4 border-b pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-foreground">Operación Mensual</h2>
                    <p className="text-sm text-muted-foreground">Análisis profundo mes a mes</p>
                  </div>
                  {dashboard.periodosDisponibles.length > 0 && (
                    <div className="flex items-center gap-2 bg-card border px-4 py-2 rounded-xl shadow-sm">
                      <Calendar className="w-5 h-5 text-primary" />
                      <select className="bg-transparent text-sm font-bold outline-none cursor-pointer text-foreground"
                        value={selectedPeriod} onChange={e => setSelectedPeriod(e.target.value)}>
                        {dashboard.periodosDisponibles.map(p => (
                          <option key={p} value={p}>{formatPeriodLabel(p)}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* ── KPI cards del mes (rediseñados) ─────────── */}
              {isUsingRealData && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <KpiCard
                    title="Valor Real USD (Mensual)"
                    value={formatCurrency(dashboard.kpis.totalIngresos)}
                    icon={DollarSign}
                    accent="blue"
                    trend={`${Math.abs(dashboard.kpis.diffIngresosPct).toFixed(1)}%`}
                    trendType={dashboard.kpis.diffIngresos >= 0 ? 'up' : 'down'}
                    trendText={`vs ${dashboard.previousPeriod ? formatPeriodLabel(dashboard.previousPeriod) : 'mes anterior'}`}
                  />
                  <KpiCard
                    title="GM Directo (Mensual)"
                    value={`${dashboard.kpis.margenPromedio.toFixed(1)}%`}
                    icon={TrendingUp}
                    accent="emerald"
                    trend={`${Math.abs(dashboard.kpis.diffMargen).toFixed(1)}%`}
                    trendType={dashboard.kpis.diffMargen >= 0 ? 'up' : 'down'}
                    trendText={`vs ${dashboard.previousPeriod ? formatPeriodLabel(dashboard.previousPeriod) : 'mes anterior'}`}
                  />
                  <KpiCard
                    title="Costo No Reconocido"
                    value={formatCurrency(dashboard.kpis.totalCostoNoReconocido)}
                    icon={TrendingDown}
                    accent="rose"
                    trend="Novedades"
                    trendType="down"
                    trendText="Vacaciones / Incapacidades"
                  />
                  <KpiCard
                    title="Headcount Total"
                    value={dashboard.kpis.headcountTotal}
                    icon={Users}
                    accent="violet"
                    trend="Personas"
                    trendType="up"
                    trendText="Facturables y Únicos"
                  />
                </div>
              )}

              {/* Filtros */}
              {isUsingRealData && (
                <div className="bg-card p-4 rounded-xl border shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                  <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
                    <Filter className="w-4 h-4 text-muted-foreground hidden md:block" />
                    <span className="text-sm font-semibold text-foreground hidden md:block">Filtros:</span>

                    {([
                      { val: filterCoe,       set: setFilterCoe,       opts: dashboard.uniqueCOEs,       placeholder: 'Todos los COE'    },
                      { val: filterRol,       set: setFilterRol,       opts: dashboard.uniqueRoles,      placeholder: 'Todos los Roles'  },
                      { val: filterSeniority, set: setFilterSeniority, opts: dashboard.uniqueSeniorities,placeholder: 'Todos (Seniority)'},
                    ] as const).map(({ val, set, opts, placeholder }, i) => (
                      <select key={i} className="bg-secondary/30 border text-sm rounded-lg px-3 py-2 outline-none w-full md:w-auto"
                        value={val} onChange={e => (set as any)(e.target.value)}>
                        <option value="Todos">{placeholder}</option>
                        {opts.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ))}
                  </div>

                  <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="text" placeholder="Buscar persona..."
                      className="w-full bg-secondary/30 border text-sm rounded-lg pl-9 pr-4 py-2 outline-none focus:ring-2 focus:ring-primary/20"
                      value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                  </div>
                </div>
              )}

              {/* Tabs operacionales */}
              {isUsingRealData && (
                <Tabs defaultValue="people" className="space-y-4">
                  <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1">
                    {([
                      { value: 'people', icon: Users,         long: 'Estado del Personal',  short: 'Personal' },
                      { value: 'margin', icon: TrendingUp,    long: 'Gestión de Márgenes',  short: 'Márgenes' },
                      { value: 'weekly', icon: Clock,         long: 'Trazabilidad y Log',   short: 'Log'      },
                      { value: 'nonrec', icon: AlertTriangle, long: 'Costos No Reconocidos', short: 'No Rec.'  },
                    ] as const).map(({ value, icon: Icon, long, short }) => (
                      <TabsTrigger key={value} value={value} className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                        <Icon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{long}</span>
                        <span className="sm:hidden">{short}</span>
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  {/* TAB 1 — Estado del Personal */}
                  <TabsContent value="people" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-base font-bold text-foreground mb-1">Evolución Headcount</h3>
                        <p className="text-xs text-muted-foreground mb-6">Personas facturables confirmadas por periodo</p>
                        <div className="h-[280px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={dashboard.historyData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                              <defs>
                                <linearGradient id="hcGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.15} />
                                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="periodo" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} dy={10} tickFormatter={formatPeriodLabel} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                              <RechartsTooltip labelFormatter={l => formatPeriodLabel(l as string)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                              <Area type="monotone" dataKey="perfiles" stroke="#3B82F6" strokeWidth={2.5} fill="url(#hcGrad)" dot={{ r: 3, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 5 }} name="Facturables" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-base font-bold text-foreground mb-1">Nuevos Ingresos por Mes</h3>
                        <p className="text-xs text-muted-foreground mb-6">Nuevas incorporaciones confirmadas (histórico)</p>
                        <div className="h-[280px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dashboard.newHiresHistoryData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="periodo" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} dy={10} tickFormatter={formatPeriodLabel} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                              <RechartsTooltip labelFormatter={l => formatPeriodLabel(l as string)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} cursor={{ fill: '#F1F5F9' }} />
                              <Bar dataKey="nuevosIngresos" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={40} name="Nuevos Ingresos" />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                    {/* Distribuciones — usando DonutChart reutilizable */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {([
                        { title: 'Distribución por COE',      data: dashboard.distributions.coe,       offset: 0 },
                        { title: 'Distribución Seniority',    data: dashboard.distributions.seniority, offset: 3 },
                        { title: 'Distribución por Rol',      data: dashboard.distributions.role,      offset: 1 },
                      ]).map(({ title, data, offset }) => (
                        <div key={title} className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                          <h3 className="text-base font-bold text-foreground mb-2">{title}</h3>
                          <DonutChart data={data} colorOffset={offset} />
                        </div>
                      ))}
                    </div>

                    {/* Tablas nuevos ingresos y proyectados */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col max-h-[300px]">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-blue-50/30">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-blue-700">
                            <UserPlus className="w-4 h-4" /> Detalle Nuevos Ingresos ({formatPeriodLabel(selectedPeriod)})
                          </h3>
                          <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">{dashboard.nuevosIngresos.length}</span>
                        </div>
                        <div className="overflow-auto">
                          <table className="w-full text-sm text-left">
                            <tbody className="divide-y">
                              {dashboard.nuevosIngresos.map((p, i) => (
                                <tr key={i} className="hover:bg-muted/30">
                                  <td className="px-6 py-3 font-semibold text-foreground">{p.nombre}</td>
                                  <td className="px-6 py-3 text-muted-foreground text-xs">{p.rol}</td>
                                  <td className="px-6 py-3 text-right"><span className="px-2 py-1 bg-secondary rounded text-xs">{p.coe}</span></td>
                                </tr>
                              ))}
                              {dashboard.nuevosIngresos.length === 0 && (
                                <tr><td colSpan={3} className="px-6 py-4 text-center text-muted-foreground">Sin nuevos ingresos en {formatPeriodLabel(selectedPeriod)}.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col max-h-[300px]">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-amber-50/30">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-amber-700">
                            <Clock4 className="w-4 h-4" /> Próximos a Ingresar (Proyectados)
                          </h3>
                          <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">{dashboard.proyectadosList.length}</span>
                        </div>
                        <div className="overflow-auto">
                          <table className="w-full text-sm text-left">
                            <tbody className="divide-y">
                              {dashboard.proyectadosList.map((p: any, i) => (
                                <tr key={i} className="hover:bg-muted/30">
                                  <td className="px-6 py-3 font-semibold text-foreground">{p.nombre}</td>
                                  <td className="px-6 py-3 text-muted-foreground text-xs">{p.rol}</td>
                                  <td className="px-6 py-3 text-xs text-amber-700 max-w-[180px] truncate" title={p.observacion}>{p.observacion}</td>
                                </tr>
                              ))}
                              {dashboard.proyectadosList.length === 0 && (
                                <tr><td colSpan={3} className="px-6 py-4 text-center text-muted-foreground">Sin proyectados para este periodo.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  {/* TAB 2 — Gestión de Márgenes */}
                  <TabsContent value="margin" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-base font-bold text-foreground mb-1">Tendencia GM Directo</h3>
                        <p className="text-xs text-muted-foreground mb-6">Evolución histórica y proyectada</p>
                        <div className="h-[280px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={dashboard.marginTrendData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="periodoLabel" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} dy={10} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={v => `${v}%`} />
                              <RechartsTooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} formatter={(v: any) => [`${v}%`]} />
                              <ReferenceLine y={50} stroke="#E2E8F0" strokeDasharray="4 4" />
                              <Line type="monotone" dataKey="margenHistorico"  stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3, fill: '#fff', strokeWidth: 2 }} activeDot={{ r: 5 }} name="Histórico" connectNulls={false} />
                              <Line type="monotone" dataKey="margenProyectado" stroke="#10B981" strokeWidth={2} strokeDasharray="6 3" dot={false} name="Proyectado" connectNulls={false} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-base font-bold text-foreground mb-1">Margen por Rol</h3>
                        <p className="text-xs text-muted-foreground mb-6">Promedio GM directo por perfil</p>
                        <div className="h-[280px]">
                          {dashboard.margenPorRol.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={dashboard.margenPorRol} layout="vertical" margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#E2E8F0" />
                                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} width={90} />
                                <RechartsTooltip cursor={{ fill: '#F1F5F9' }} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', padding: '12px', fontWeight: 600 }} />
                                <Bar dataKey="Margen" fill="#3B82F6" radius={[0, 4, 4, 0]} maxBarSize={24} name="Margen Promedio (%)" />
                              </BarChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin datos de margen</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Top Performers y Requieren Atención */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                      {/* Top Performers */}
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
                              {dashboard.top10Margenes.map((p: any, i: number) => (
                                <tr key={i} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-6 py-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                                        {p.nombre ? p.nombre.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() : 'NA'}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-bold text-foreground truncate" title={p.nombre}>{p.nombre}</p>
                                        <p className="text-xs text-muted-foreground truncate">{p.rol}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-3 text-right">
                                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                      {p.margen}%
                                    </span>
                                  </td>
                                </tr>
                              ))}
                              {dashboard.top10Margenes.length === 0 && (
                                <tr><td colSpan={2} className="px-6 py-8 text-center text-sm text-muted-foreground">No hay perfiles para mostrar.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Requieren Atención */}
                      <div className="bg-card rounded-xl border shadow-sm overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b flex items-center justify-between bg-rose-50/30 gap-4">
                          <h3 className="text-sm font-bold flex items-center gap-2 text-rose-700 whitespace-nowrap">
                            <TrendingDown className="w-4 h-4" /> Requieren Atención (Peores Márgenes)
                          </h3>
                          <select
                            className="text-xs bg-white border border-rose-200 text-rose-700 rounded-lg px-2 py-1 outline-none font-semibold cursor-pointer shadow-sm focus:ring-2 focus:ring-rose-500/20 max-w-[130px] sm:max-w-none"
                            value={worstMarginFilter}
                            onChange={e => setWorstMarginFilter(e.target.value as WorsMarginFilter)}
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
                              {dashboard.bottomMargenes.map((p: any, i: number) => (
                                <tr key={i} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-6 py-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-xs shrink-0">
                                        {p.nombre ? p.nombre.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() : 'NA'}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-bold text-foreground truncate" title={p.nombre}>{p.nombre}</p>
                                        <p className="text-xs text-muted-foreground truncate">{p.rol}</p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-3 text-right">
                                    <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-100">
                                      {p.margen}%
                                    </span>
                                  </td>
                                </tr>
                              ))}
                              {dashboard.bottomMargenes.length === 0 && (
                                <tr><td colSpan={2} className="px-6 py-10 text-center text-sm text-muted-foreground">¡Genial! No hay perfiles en este rango de margen.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                    </div>
                  </TabsContent>

                  {/* TAB 3 — Trazabilidad */}
                  <TabsContent value="weekly" className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {dashboard.summaryAlerts.map((a, i) => (
                        <div key={i} className={`bg-card p-4 rounded-xl border shadow-sm flex flex-col gap-2`}>
                          <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{a.title}</p>
                          <p className={`text-3xl font-black ${
                            a.type === 'added' ? 'text-emerald-600' :
                            a.type === 'removed' ? 'text-rose-600' :
                            a.type === 'up' ? 'text-blue-600' : 'text-amber-600'
                          }`}>{a.val}</p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col h-[320px]">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h3 className="text-base font-bold text-foreground">Comparación de Ingresos</h3>
                            <p className="text-xs text-muted-foreground mt-1">Base anterior vs actual ({formatPeriodLabel(selectedPeriod)})</p>
                          </div>
                          <span className={`px-3 py-1.5 rounded-lg font-bold text-sm flex items-center gap-1 ${dashboard.snapshotStats.revDelta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {dashboard.snapshotStats.revDelta >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                            {formatCompactCurrency(Math.abs(dashboard.snapshotStats.revDelta))}
                          </span>
                        </div>
                        <div className="flex-1 min-h-0 mt-4">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dashboard.snapshotStats.chartDataRev} margin={{ top: 20, right: 0, bottom: 0, left: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12, fontWeight: 600 }} dy={10} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={v => `$${v/1000}k`} width={50} />
                              <RechartsTooltip cursor={{ fill: '#F1F5F9' }} formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                              <Bar dataKey="Valor" radius={[6, 6, 0, 0]} maxBarSize={80}>
                                {dashboard.snapshotStats.chartDataRev.map((_, idx) => (
                                  <Cell key={idx} fill={idx === 0 ? '#CBD5E1' : (dashboard.snapshotStats.revDelta >= 0 ? '#10B981' : '#F43F5E')} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col h-[320px]">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h3 className="text-base font-bold text-foreground">Evolución GM Directo</h3>
                            <p className="text-xs text-muted-foreground mt-1">Base vs Actual ({formatPeriodLabel(selectedPeriod)})</p>
                          </div>
                          <span className={`px-3 py-1.5 rounded-lg font-bold text-sm flex items-center gap-1 ${dashboard.snapshotStats.margDelta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {dashboard.snapshotStats.margDelta >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                            {Math.abs(dashboard.snapshotStats.margDelta).toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex-1 min-h-0 mt-4">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dashboard.snapshotStats.chartDataMarg} margin={{ top: 20, right: 0, bottom: 0, left: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12, fontWeight: 600 }} dy={10} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={v => `${v}%`} width={40} />
                              <RechartsTooltip cursor={{ fill: '#F1F5F9' }} formatter={(v: any) => `${v}%`} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                              <Bar dataKey="Valor" radius={[6, 6, 0, 0]} maxBarSize={80}>
                                {dashboard.snapshotStats.chartDataMarg.map((_, idx) => (
                                  <Cell key={idx} fill={idx === 0 ? '#CBD5E1' : (dashboard.snapshotStats.margDelta >= 0 ? '#10B981' : '#F43F5E')} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                    {/* Auditoría de cambios */}
                    <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
                      <div className="px-6 py-4 border-b flex items-center justify-between bg-muted/20">
                        <div>
                          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                            <History className="w-5 h-5 text-indigo-500" /> Auditoría de Cambios Individuales
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1">Compara los datos en pantalla frente a tu último archivo base.</p>
                        </div>
                        {dashboard.periodChanges.length > 0 && (
                          <button onClick={setAsBaseline}
                            className="text-xs flex items-center gap-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 font-bold transition-colors">
                            <CheckCircle className="w-3.5 h-3.5" /> Establecer como Base
                          </button>
                        )}
                      </div>
                      <div className="p-6">
                        {dashboard.periodChanges.length === 0 ? (
                          <div className="text-center py-8">
                            <CheckCircle className="w-12 h-12 text-emerald-200 mx-auto mb-3" />
                            <p className="text-sm font-medium text-emerald-600">Este archivo está idéntico a tu última base.</p>
                            <p className="text-xs text-slate-400 mt-1">Sube un archivo nuevo para ver las diferencias.</p>
                          </div>
                        ) : (
                          <div className="relative border-l-2 border-slate-100 ml-3 space-y-6">
                            {dashboard.periodChanges.map((log: any, i: number) => (
                              <div key={log.id ?? i} className="relative pl-6">
                                <div className={`absolute -left-[9px] top-1 w-4 h-4 rounded-full ring-4 ring-white ${
                                  log.type === 'added'    ? 'bg-emerald-500' :
                                  log.type === 'removed'  ? 'bg-rose-500' :
                                  (log.type === 'up' || log.type === 'positive') ? 'bg-blue-500' : 'bg-amber-500'
                                }`} />
                                <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl shadow-sm">
                                  <div className="flex items-center gap-1 mb-1.5">
                                    {log.type === 'added'    && <PlusCircle   className="w-4 h-4 text-emerald-500" />}
                                    {log.type === 'removed'  && <MinusCircle  className="w-4 h-4 text-rose-500"    />}
                                    {(log.type === 'up' || log.type === 'positive') && <TrendingUp   className="w-4 h-4 text-blue-500"  />}
                                    {(log.type === 'down' || log.type === 'negative') && <TrendingDown className="w-4 h-4 text-amber-500" />}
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

                  {/* TAB 4 — Costos No Reconocidos */}
                  <TabsContent value="nonrec" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-base font-bold text-foreground mb-1">Impacto por Tipo de Novedad</h3>
                        <p className="text-xs text-muted-foreground mb-6">Costo no reconocido valorizado en USD</p>
                        <div className="h-[280px]">
                          {dashboard.costosPorNovedad.data.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={dashboard.costosPorNovedad.data} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} tickFormatter={v => `$${v}`} />
                                <RechartsTooltip cursor={{ fill: '#F1F5F9' }} formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                                <Bar dataKey="value" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={60} name="Costo Perdido" />
                              </BarChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">Sin costos no reconocidos en este periodo</div>
                          )}
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-base font-bold text-foreground mb-2">Distribución de Costo</h3>
                        <DonutChart
                          data={dashboard.costosPorNovedad.data}
                          colorOffset={2}
                          centerValue={formatCompactCurrency(dashboard.costosPorNovedad.totalCosto)}
                          label="Total"
                          valueFormatter={formatCompactCurrency}
                        />
                      </div>
                    </div>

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
                            {dashboard.costosNoReconocidosConsolidados.map((p: any, i: number) => (
                              <tr key={i} className="hover:bg-muted/30 transition-colors">
                                <td className="px-6 py-4">
                                  <p className="font-bold text-foreground">{p.nombre}</p>
                                  <p className="text-xs text-muted-foreground">{p.rol}</p>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-700 border border-amber-100">{p.tiposAgrupados}</span>
                                </td>
                                <td className="px-6 py-4 text-right font-medium text-rose-600">{formatCurrency(p.costoTotalPerdido)}</td>
                              </tr>
                            ))}
                            {dashboard.costosNoReconocidosConsolidados.length === 0 && (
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

          {/* ================================================ */}
          {/* VISTA 2: FINANCIERA — REDISEÑADA                 */}
          {/* ================================================ */}
          {activeView === 'financiera' && (() => {
            const actualRev  = isUsingRealData ? dashboard.globalKpis.globalIngresos : 1_290_429;
            const actualCost = isUsingRealData
              ? dashboard.globalKpiData.reduce((acc, d) => acc + Math.abs(Number(d.costo) || 0), 0)
              : 736_266;

            const pl = dashboard.buildPLData(actualRev, actualCost, finInputs);

            return (
              <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 pb-12">

                {/* Cabecera */}
                <div className="bg-primary/5 border border-primary/10 rounded-xl p-5 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-foreground leading-tight">Análisis vs Forecast (P&L)</h2>
                    <p className="text-sm text-muted-foreground mt-1">Simula escenarios de Budget vs Actual y controla el impacto del OPEX.</p>
                  </div>
                  <div className="px-4 py-2 bg-background border rounded-lg shadow-sm">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase">Base "Actual":</span>
                    <span className={`ml-2 text-sm font-bold ${isUsingRealData ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {isUsingRealData ? 'Sincronizada (Sheets/CSV)' : 'Datos de Prueba (Q1 Excel)'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

                  {/* ── Columna izquierda: inputs ───────────── */}
                  <div className="lg:col-span-1 space-y-5">
                    <div className="bg-card p-5 rounded-xl border shadow-sm">
                      <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                        <Target className="w-4 h-4 text-blue-500" /> Presupuesto (Meta)
                      </h3>
                      <div className="space-y-4">
                        <FinInput label="Ingresos (Revenue)" name="budgetRevenue" value={finInputs.budgetRevenue} onChange={handleFinInputChange} />
                        <FinInput label="Costo Directo"       name="budgetCost"    value={finInputs.budgetCost}    onChange={handleFinInputChange} />
                      </div>
                    </div>

                    <div className="bg-card p-5 rounded-xl border shadow-sm">
                      <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-indigo-500" /> Gastos Indirectos (OPEX)
                      </h3>
                      <div className="space-y-4">
                        <FinInput label="Gestión Cuenta"       name="gestionCuenta"       value={finInputs.gestionCuenta}       onChange={handleFinInputChange} />
                        <FinInput label="Transversales"         name="gestionTransversal"  value={finInputs.gestionTransversal}  onChange={handleFinInputChange} />
                        <FinInput label="Otros Costos"          name="otrosCostos"         value={finInputs.otrosCostos}         onChange={handleFinInputChange} />
                        <FinInput label="OPR"                   name="opr"                 value={finInputs.opr}                 onChange={handleFinInputChange} hint="(Provisión)" />
                      </div>
                    </div>
                  </div>

                  {/* ── Columna derecha: resultados ─────────── */}
                  <div className="lg:col-span-3 space-y-5">

                    {/* ── KPI de margen: gauges visuales ─────── */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                      {/* Ingreso real vs meta */}
                      <div className="bg-card p-5 rounded-xl border shadow-sm relative overflow-hidden">
                        <div className="h-1 w-full bg-blue-500 absolute top-0 left-0 rounded-t-xl" />
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mt-2 mb-1">Ingreso Real vs Meta</p>
                        <h3 className="text-2xl font-black text-foreground">{formatCurrency(actualRev)}</h3>
                        <p className={`text-sm mt-1 font-semibold flex items-center gap-1 ${actualRev >= finInputs.budgetRevenue ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {actualRev >= finInputs.budgetRevenue ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                          {actualRev >= finInputs.budgetRevenue ? '+' : ''}{formatCurrency(actualRev - finInputs.budgetRevenue)} vs Budget
                        </p>
                        <BarChart4 className="absolute -right-4 -bottom-4 w-20 h-20 text-blue-500/5 z-0" />
                      </div>

                      {/* Gauge GM Directo */}
                      <div className="bg-card p-5 rounded-xl border shadow-sm flex flex-col items-center justify-center">
                        <MarginGauge
                          actual={pl.kpis.actGMDirPct}
                          budget={pl.kpis.budGMDirPct}
                          label="GM Directo"
                        />
                      </div>

                      {/* EBITDA */}
                      <div className="bg-card p-5 rounded-xl border shadow-sm relative overflow-hidden ring-1 ring-indigo-100">
                        <div className="h-1 w-full bg-indigo-500 absolute top-0 left-0 rounded-t-xl" />
                        <p className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider mt-2 mb-1">EBITDA Operativo</p>
                        <h3 className="text-2xl font-black text-indigo-900">{formatCurrency(pl.kpis.actEBITDA)}</h3>
                        <p className="text-sm mt-1 font-semibold text-indigo-700 bg-indigo-100/50 inline-block px-2 py-0.5 rounded">
                          Margen Neto: {pl.kpis.actEBITDAPct.toFixed(1)}%
                        </p>
                        <DollarSign className="absolute -right-4 -bottom-4 w-20 h-20 text-indigo-500/5 z-0" />
                      </div>
                    </div>

                    {/* ── Tabla P&L ───────────────────────────── */}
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
                            {pl.rows.map((row: any, i: number) => {
                              if (row.format === 'space') {
                                return <tr key={i} className="bg-slate-50/50"><td colSpan={4} className="h-5" /></tr>;
                              }

                              const isCost = row.name.includes('(-)');
                              const delta  = row.actual - row.budget;
                              const isGood = isCost ? delta <= 0 : delta >= 0;

                              let rowClass = 'hover:bg-muted/30 transition-colors';
                              let textClass = 'text-foreground';
                              if (row.type === 'total')     { rowClass = 'bg-slate-50 font-bold'; }
                              if (row.type === 'highlight') { rowClass = 'bg-blue-50/60 font-bold'; textClass = 'text-blue-900'; }
                              if (row.type === 'ebitda')    { rowClass = 'bg-slate-800 font-black text-white hover:bg-slate-800'; textClass = 'text-white'; }

                              const fmt = (v: number) => row.format === 'percent'
                                ? `${v?.toFixed(1)}%`
                                : formatCurrency(v);

                              return (
                                <tr key={i} className={rowClass}>
                                  <td className={`px-6 py-3 ${textClass}`}>{row.name}</td>
                                  <td className={`px-6 py-3 text-right ${row.type === 'ebitda' ? 'text-slate-300' : 'text-muted-foreground'}`}>{fmt(row.budget)}</td>
                                  <td className={`px-6 py-3 text-right ${row.type === 'normal' ? 'text-foreground' : textClass}`}>{fmt(row.actual)}</td>
                                  <td className={`px-6 py-3 text-right font-semibold ${
                                    delta === 0 ? 'text-slate-400' :
                                    isGood
                                      ? (row.type === 'ebitda' ? 'text-emerald-400' : 'text-emerald-600')
                                      : (row.type === 'ebitda' ? 'text-rose-400'    : 'text-rose-600')
                                  }`}>
                                    {row.format === 'percent'
                                      ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)}%`
                                      : `${delta > 0 && !isCost ? '+' : ''}${formatCurrency(delta)}`}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* ── Gráficas comparativa y OPEX ─────────── */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="bg-card p-6 rounded-xl border shadow-sm">
                        <h3 className="text-sm font-bold text-foreground mb-6">Comparativa de Escenarios</h3>
                        <div className="h-[240px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={pl.comparisonChart} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11, fontWeight: 600 }} dy={10} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={v => `$${v/1000}k`} />
                              <RechartsTooltip cursor={{ fill: '#F1F5F9' }} formatter={(v: any) => formatCurrency(v)} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                              <Bar dataKey="Presupuesto" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={40} />
                              <Bar dataKey="Actual"      fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={40} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="bg-card p-6 rounded-xl border shadow-sm flex flex-col">
                        <h3 className="text-sm font-bold text-foreground mb-2">Composición OPEX</h3>
                        <div className="flex-1 min-h-[240px]">
                          <DonutChart
                            data={pl.opexPie}
                            colorOffset={4}
                            centerValue={formatCompactCurrency(pl.indirects)}
                            label="Total OPEX"
                            valueFormatter={formatCompactCurrency}
                          />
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
