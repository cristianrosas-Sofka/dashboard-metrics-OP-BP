// ============================================================
// hooks/useDashboardData.ts
// Custom hook que centraliza TODOS los cálculos derivados del
// estado principal. El componente solo consume valores listos.
// ============================================================

import { useMemo } from 'react';
import {
  ParsedRow,
  calcularCostoNoReconocido,
  calculateGMDirecto,
  esPersonaValidaParaHeadcount,
  isProyectado,
  isValidForMargin,
  isFacturable,
  isInvalidPeriod,
  isCurrentMonth,
  getBaseRole,
  getYYYYMM,
  formatPeriodLabel,
  analizarObservacionIngreso,
  formatCurrency,
  tieneMotivoAjuste,
} from '../utils/dashboard';

// ─── Tipos de filtros ─────────────────────────────────────────
export interface DashboardFilters {
  coe: string;
  rol: string;
  seniority: string;
  searchQuery: string;
}

export type WorsMarginFilter = 'top5' | 'lt30' | '30to40' | '40to50' | 'gt50';

// ─── Tipo de entrada del hook ─────────────────────────────────
interface UseDashboardDataArgs {
  appData: ParsedRow[];
  baselineData: ParsedRow[];
  selectedPeriod: string;
  selectedGlobalPeriods: string[];
  filters: DashboardFilters;
  worstMarginFilter: WorsMarginFilter;
}

// ─── Hook principal ───────────────────────────────────────────
export function useDashboardData({
  appData,
  baselineData,
  selectedPeriod,
  selectedGlobalPeriods,
  filters,
  worstMarginFilter,
}: UseDashboardDataArgs) {

  // ── Periodos disponibles ──────────────────────────────────
  const periodosDisponibles = useMemo(
    () =>
      [...new Set(appData.map(d => d.periodo))]
        .filter(p => !isInvalidPeriod(p as string))
        .sort((a, b) => getYYYYMM(b as string) - getYYYYMM(a as string)) as string[],
    [appData]
  );

  // ── Valores únicos para filtros ───────────────────────────
  const uniqueCOEs = useMemo(
    () => [...new Set(appData.map(d => d.coe).filter(Boolean))].sort() as string[],
    [appData]
  );
  const uniqueRoles = useMemo(
    () => [...new Set(appData.map(d => getBaseRole(d.rol)).filter(Boolean))].sort(),
    [appData]
  );
  const uniqueSeniorities = useMemo(
    () => [...new Set(appData.map(d => d.seniority).filter(Boolean))].sort() as string[],
    [appData]
  );

  // ── Función de filtrado (estable) ─────────────────────────
  const applyFilters = useMemo(
    () => (data: ParsedRow[]) =>
      data.filter(d => {
        if (filters.coe !== 'Todos' && d.coe !== filters.coe) return false;
        if (filters.rol !== 'Todos' && getBaseRole(d.rol) !== filters.rol) return false;
        if (filters.seniority !== 'Todos' && d.seniority !== filters.seniority) return false;
        if (
          filters.searchQuery &&
          !String(d.nombre).toLowerCase().includes(filters.searchQuery.toLowerCase())
        )
          return false;
        return true;
      }),
    [filters]
  );

  // ── Datos del periodo actual y anterior ───────────────────
  const currentDataRaw = useMemo(
    () => appData.filter(d => d.periodo === selectedPeriod),
    [appData, selectedPeriod]
  );

  const previousPeriod =
    periodosDisponibles[periodosDisponibles.indexOf(selectedPeriod) + 1] ?? null;

  const previousDataRaw = useMemo(
    () => appData.filter(d => d.periodo === previousPeriod),
    [appData, previousPeriod]
  );

  const currentData = useMemo(() => applyFilters(currentDataRaw), [applyFilters, currentDataRaw]);
  const previousData = useMemo(() => applyFilters(previousDataRaw), [applyFilters, previousDataRaw]);

  // ── Facturables del mes actual ────────────────────────────
  const facturablesCurrent = useMemo(
    () =>
      currentData.filter(
        d => isFacturable(d) && esPersonaValidaParaHeadcount(d)
      ),
    [currentData]
  );

  // ── KPIs del periodo seleccionado ─────────────────────────
  const kpis = useMemo(() => {
    const totalIngresos     = currentData.reduce((s, d) => s + (Number(d.ingresos) || 0), 0);
    const totalIngresosPrev = previousData.reduce((s, d) => s + (Number(d.ingresos) || 0), 0);
    const diffIngresos      = totalIngresos - totalIngresosPrev;
    const diffPct           = totalIngresosPrev === 0 ? 0 : (diffIngresos / totalIngresosPrev) * 100;

    const totalCostoNoReconocido = currentData.reduce(
      (s, d) => s + calcularCostoNoReconocido(d), 0
    );

    const margenPromedio     = calculateGMDirecto(currentData);
    const margenPromedioPrev = calculateGMDirecto(previousData);
    const diffMargen         = margenPromedio - margenPromedioPrev;

    const headcountTotal = new Set(facturablesCurrent.map(d => d.nombre)).size;

    return {
      totalIngresos,
      totalCostoNoReconocido,
      margenPromedio,
      headcountTotal,
      diffIngresosPct: diffPct,
      diffIngresos,
      diffMargen,
    };
  }, [currentData, previousData, facturablesCurrent]);

  // ── KPIs globales (todos los periodos o selección) ────────
  const globalKpiData = useMemo(() => {
    let data = appData.filter(
      d => !isInvalidPeriod(d.periodo) && isFacturable(d)
    );
    if (selectedGlobalPeriods.length > 0)
      data = data.filter(d => selectedGlobalPeriods.includes(d.periodo as string));
    return data;
  }, [appData, selectedGlobalPeriods]);

  const globalKpis = useMemo(() => {
    const globalIngresos         = globalKpiData.reduce((s, d) => s + (Number(d.ingresos) || 0), 0);
    const globalCostoNoReconocido= globalKpiData.reduce((s, d) => s + calcularCostoNoReconocido(d), 0);
    const globalMargenPromedio   = calculateGMDirecto(globalKpiData);
    const globalPersonalActivo   = new Set(
      appData.filter(
        d => isCurrentMonth(d.periodo as string) && isFacturable(d) && esPersonaValidaParaHeadcount(d)
      ).map(d => d.nombre)
    ).size;

    return { globalIngresos, globalCostoNoReconocido, globalMargenPromedio, globalPersonalActivo };
  }, [globalKpiData, appData]);

  // ── Distribuciones de pie charts ─────────────────────────
  const distributions = useMemo(() => {
    const buildDist = (getKey: (d: ParsedRow) => string, fallback: string) => {
      const dist: Record<string, number> = {};
      const seen = new Set<string>();
      facturablesCurrent.forEach(d => {
        const key  = getKey(d) || fallback;
        const uKey = `${key}-${d.nombre}`;
        if (!seen.has(uKey)) { seen.add(uKey); dist[key] = (dist[key] || 0) + 1; }
      });
      return Object.entries(dist)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);
    };

    return {
      coe:       buildDist(d => d.coe as string,            'Sin COE'),
      seniority: buildDist(d => d.seniority as string,      'Sin Seniority'),
      role:      buildDist(d => getBaseRole(d.rol),         'Sin Rol'),
    };
  }, [facturablesCurrent]);

  // ── Evolución headcount ───────────────────────────────────
  const historyData = useMemo(() => {
    const history: Record<string, Set<string>> = {};
    appData.forEach(d => {
      if (isInvalidPeriod(d.periodo)) return;
      if (filters.coe !== 'Todos' && d.coe !== filters.coe) return;
      if (filters.rol !== 'Todos' && getBaseRole(d.rol) !== filters.rol) return;
      if (filters.seniority !== 'Todos' && d.seniority !== filters.seniority) return;
      if (isFacturable(d) && esPersonaValidaParaHeadcount(d)) {
        const p = d.periodo as string;
        if (!history[p]) history[p] = new Set();
        history[p].add(d.nombre);
      }
    });
    return Object.entries(history)
      .map(([periodo, set]) => ({ periodo, perfiles: set.size }))
      .sort((a, b) => getYYYYMM(a.periodo) - getYYYYMM(b.periodo));
  }, [appData, filters.coe, filters.rol, filters.seniority]);

  // ── Nuevos ingresos histórico ─────────────────────────────
  const newHiresHistoryData = useMemo(() => {
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => getYYYYMM(a) - getYYYYMM(b));
    const result: { periodo: string; nuevosIngresos: number }[] = [];
    let previousNames = new Set<string>();

    sortedPeriods.forEach(period => {
      if (isInvalidPeriod(period)) return;
      const periodData = appData.filter(
        d =>
          d.periodo === period &&
          isFacturable(d) &&
          esPersonaValidaParaHeadcount(d) &&
          (filters.coe === 'Todos' || d.coe === filters.coe) &&
          (filters.rol === 'Todos' || getBaseRole(d.rol) === filters.rol) &&
          (filters.seniority === 'Todos' || d.seniority === filters.seniority)
      );

      const unique = Array.from(new Map(periodData.map(i => [i.nombre, i])).values());
      const newHiresCount = unique.filter(
        c => analizarObservacionIngreso(c.observacion) || (previousNames.size > 0 && !previousNames.has(c.nombre))
      ).length;

      previousNames = new Set(periodData.map(d => d.nombre));
      result.push({ periodo: period, nuevosIngresos: newHiresCount });
    });
    return result;
  }, [appData, periodosDisponibles, filters.coe, filters.rol, filters.seniority]);

  // ── Trend de margen ───────────────────────────────────────
  const marginTrendData = useMemo(() => {
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => getYYYYMM(a) - getYYYYMM(b));
    const now           = new Date();
    const currentYYYYMM = now.getFullYear() * 100 + (now.getMonth() + 1);

    return sortedPeriods.map(period => {
      const pYYYYMM    = getYYYYMM(period);
      const isHistorical = pYYYYMM <= currentYYYYMM;
      const isFuture     = pYYYYMM >= currentYYYYMM;
      const periodData   = appData.filter(d => d.periodo === period && isFacturable(d));
      const avgMargin    = calculateGMDirecto(periodData);
      return {
        periodoOriginal:  period,
        periodoLabel:     formatPeriodLabel(period),
        margenHistorico:  isHistorical ? parseFloat(avgMargin.toFixed(1)) : null,
        margenProyectado: isFuture     ? parseFloat(avgMargin.toFixed(1)) : null,
        pYYYYMM,
      };
    });
  }, [appData, periodosDisponibles]);

  // ── Margen por rol ────────────────────────────────────────
  const margenPorRol = useMemo(() => {
    const roles: Record<string, { sum: number; count: number }> = {};
    facturablesCurrent
      .filter(d => isValidForMargin(d) && !String(d.rol ?? '').toLowerCase().match(/\((media|alta)\)/))
      .forEach(d => {
        const key = getBaseRole(d.rol);
        if (!roles[key]) roles[key] = { sum: 0, count: 0 };
        roles[key].sum   += d.margen as number;
        roles[key].count += 1;
      });
    return Object.entries(roles)
      .map(([name, { sum, count }]) => ({ name, Margen: Math.round(sum / count) }))
      .sort((a, b) => b.Margen - a.Margen);
  }, [facturablesCurrent]);

  // ── Top / Bottom personas por margen ─────────────────────
  const { top10Margenes, bottomMargenes } = useMemo(() => {
    const personasOperativas = currentData.filter(
      d => d.margen !== null && !isNaN(d.margen as number) && !tieneMotivoAjuste(d.motivoAjuste)
    );

    // Consolidar filas de la misma persona
    const map: Record<string, any> = {};
    personasOperativas.forEach(d => {
      if (!map[d.nombre]) {
        map[d.nombre] = { ...d, ingresosTotales: Number(d.ingresos) || 0, costoTotal: Number(d.costo) || 0 };
      } else {
        map[d.nombre].ingresosTotales += Number(d.ingresos) || 0;
        map[d.nombre].costoTotal      += Number(d.costo) || 0;
      }
    });

    const consolidadas = Object.values(map).map((p: any) => {
      p.margenCalculado = p.ingresosTotales > 0 ? (1 - p.costoTotal / p.ingresosTotales) * 100 : 0;
      p.margen = Math.round(p.margenCalculado);
      return p;
    });

    const sorted       = [...consolidadas].sort((a, b) => b.margenCalculado - a.margenCalculado);
    const top10Margenes = sorted.slice(0, 10);

    let bottomMargenes = [...consolidadas].sort((a, b) => a.margenCalculado - b.margenCalculado);
    if (worstMarginFilter === 'top5')   bottomMargenes = bottomMargenes.slice(0, 5);
    else if (worstMarginFilter === 'lt30')   bottomMargenes = bottomMargenes.filter(p => p.margenCalculado < 30);
    else if (worstMarginFilter === '30to40') bottomMargenes = bottomMargenes.filter(p => p.margenCalculado >= 30 && p.margenCalculado < 40);
    else if (worstMarginFilter === '40to50') bottomMargenes = bottomMargenes.filter(p => p.margenCalculado >= 40 && p.margenCalculado <= 50);
    else if (worstMarginFilter === 'gt50')   bottomMargenes = bottomMargenes.filter(p => p.margenCalculado > 50);

    return { top10Margenes, bottomMargenes };
  }, [currentData, worstMarginFilter]);

  // ── Nuevos ingresos del mes seleccionado ─────────────────
  const { nuevosIngresos, proyectadosList } = useMemo(() => {
    const uniqueFacturables = Array.from(
      new Map(facturablesCurrent.map(i => [i.nombre, i])).values()
    );
    const prevNames = new Set(
      previousDataRaw
        .filter(d => isFacturable(d) && esPersonaValidaParaHeadcount(d))
        .map(d => d.nombre)
    );

    const nuevosIngresos = uniqueFacturables.filter(
      c => analizarObservacionIngreso(c.observacion) || (previousDataRaw.length > 0 && !prevNames.has(c.nombre))
    );

    const proyectadosList = Array.from(
      new Map(
        currentData
          .filter(item => {
            const obs = String(item.observacion ?? '').trim().toLowerCase();
            return isProyectado(item) && obs && obs !== 'n/a' && obs !== '-';
          })
          .map(item => [item.nombre, item])
      ).values()
    );

    return { nuevosIngresos, proyectadosList };
  }, [facturablesCurrent, previousDataRaw, currentData]);

  // ── Costos no reconocidos ─────────────────────────────────
  const costosNoReconocidosConsolidados = useMemo(() => {
    const map = new Map<string, any>();
    currentData.forEach(d => {
      const costo = calcularCostoNoReconocido(d);
      if (costo <= 0) return;
      if (map.has(d.nombre)) {
        const ex = map.get(d.nombre)!;
        ex.costoTotalPerdido += costo;
        if (!ex.tiposAgrupados.includes(d.tipoNoReconocimiento))
          ex.tiposAgrupados += ` / ${d.tipoNoReconocimiento}`;
      } else {
        map.set(d.nombre, { ...d, costoTotalPerdido: costo, tiposAgrupados: d.tipoNoReconocimiento });
      }
    });
    return Array.from(map.values());
  }, [currentData]);

  const costosPorNovedad = useMemo(() => {
    const map = new Map<string, number>();
    let totalCosto = 0;
    currentData.forEach(d => {
      const costo = calcularCostoNoReconocido(d);
      if (costo <= 0) return;
      let tipo = (d.tipoNoReconocimiento ?? 'Otro').toString().trim();
      tipo = tipo.charAt(0).toUpperCase() + tipo.slice(1).toLowerCase();
      map.set(tipo, (map.get(tipo) ?? 0) + costo);
      totalCosto += costo;
    });
    const data = Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    return { data, totalCosto };
  }, [currentData]);

  // ── Snapshot / trazabilidad (baseline vs actual) ─────────
  const snapshotStats = useMemo(() => {
    const filter = (source: ParsedRow[]) =>
      source.filter(
        d => d.periodo === selectedPeriod && isFacturable(d) && esPersonaValidaParaHeadcount(d)
      );

    const oldData = filter(baselineData);
    const newData = filter(appData);

    const baseRev  = oldData.reduce((s, d) => s + (Number(d.ingresos) || 0), 0);
    const currRev  = newData.reduce((s, d) => s + (Number(d.ingresos) || 0), 0);
    const baseMarg = calculateGMDirecto(oldData);
    const currMarg = calculateGMDirecto(newData);

    return {
      baseRev, currRev, revDelta: currRev - baseRev,
      baseMarg, currMarg, margDelta: currMarg - baseMarg,
      chartDataRev:  [{ name: 'Base Anterior', Valor: baseRev }, { name: 'Semana Actual', Valor: currRev }],
      chartDataMarg: [
        { name: 'Base Anterior', Valor: parseFloat(baseMarg.toFixed(1)) },
        { name: 'Semana Actual', Valor: parseFloat(currMarg.toFixed(1)) },
      ],
    };
  }, [baselineData, appData, selectedPeriod]);

  // ── Cambios entre baseline y appData ─────────────────────
  const periodChanges = useMemo(() => {
    if (!baselineData.length || baselineData === appData) return [];

    const buildMap = (source: ParsedRow[]) => {
      const map = new Map<string, any>();
      source
        .filter(d => d.periodo === selectedPeriod && isFacturable(d))
        .forEach(d => {
          const hAsig = Number(d.horasAsignadas) || 0;
          const hRec  = Number(d.horasReconocidas) || 0;
          const ing   = Number(d.ingresos) || 0;
          const cNoRec = calcularCostoNoReconocido(d);
          if (hAsig === 0 && hRec === 0 && ing === 0 && cNoRec === 0) return;

          const name = d.nombre.trim();
          if (!map.has(name)) {
            map.set(name, { horasAsignadas: hAsig, horasReconocidas: hRec, ingresos: ing,
              costoNoReconocido: cNoRec, novedades: new Set<string>(),
              tieneHorasExtras: hAsig === 0 && hRec > 0 });
          } else {
            const e = map.get(name)!;
            e.horasAsignadas     += hAsig;
            e.horasReconocidas   += hRec;
            e.ingresos           += ing;
            e.costoNoReconocido  += cNoRec;
            if (hAsig === 0 && hRec > 0) e.tieneHorasExtras = true;
          }
          const nov = String(d.tipoNoReconocimiento ?? '').trim();
          if (nov && nov !== '0' && nov.toLowerCase() !== 'n/a' && nov !== '-')
            map.get(name)!.novedades.add(nov);
        });
      return map;
    };

    const oldMap = buildMap(baselineData);
    const newMap = buildMap(appData);
    const changes: any[] = [];

    newMap.forEach((nv, name) => {
      const ov = oldMap.get(name);
      if (!ov) {
        changes.push({ id: Math.random(), type: 'added', msg: `${name}: Se registró un nuevo perfil facturable.` });
        return;
      }
      const diffIngresos = nv.ingresos - ov.ingresos;
      if (Math.abs(diffIngresos) > 1) {
        const diffHorasRec = nv.horasReconocidas - ov.horasReconocidas;
        const extraMsg = nv.tieneHorasExtras && diffHorasRec > 0
          ? ' (Incluye horas extras facturadas)'
          : diffHorasRec !== 0
            ? ` (Por cambio de ${diffHorasRec > 0 ? '+' : ''}${diffHorasRec}h reconocidas)`
            : '';
        changes.push({
          id: Math.random(), type: diffIngresos > 0 ? 'up' : 'down',
          msg: `${name}: Reconocimiento varió de ${formatCurrency(ov.ingresos)} a ${formatCurrency(nv.ingresos)} [${diffIngresos > 0 ? '+' : ''}${formatCurrency(diffIngresos)}]${extraMsg}.`,
        });
      }
      const diffCosto = nv.costoNoReconocido - ov.costoNoReconocido;
      if (diffCosto > 0) {
        const novs = Array.from(nv.novedades).join(', ') || 'Novedad';
        changes.push({ id: Math.random(), type: 'negative', msg: `${name}: Pérdida de -${formatCurrency(diffCosto)} por: ${novs}.` });
      } else if (diffCosto < 0) {
        changes.push({ id: Math.random(), type: 'positive', msg: `${name}: Se recuperaron +${formatCurrency(Math.abs(diffCosto))} antes reportados como costo no reconocido.` });
      }
    });

    oldMap.forEach((_, name) => {
      if (!newMap.has(name))
        changes.push({ id: Math.random(), type: 'removed', msg: `${name}: Desapareció o dejó de ser facturable.` });
    });

    return changes;
  }, [baselineData, appData, selectedPeriod]);

  const summaryAlerts = useMemo(() => [
    { title: 'Nuevos Perfiles',    val: periodChanges.filter(c => c.type === 'added').length,                                 type: 'added'   },
    { title: 'Perfiles Salientes', val: periodChanges.filter(c => c.type === 'removed').length,                              type: 'removed' },
    { title: 'Métricas al Alza',   val: periodChanges.filter(c => c.type === 'up' || c.type === 'positive').length,          type: 'up'      },
    { title: 'Alertas y Novedades',val: periodChanges.filter(c => c.type === 'down' || c.type === 'negative').length,        type: 'down'    },
  ], [periodChanges]);

  // ── Variación periodo a periodo ───────────────────────────
  const variationData = useMemo(() => {
    const sortedPeriods = [...periodosDisponibles].sort((a, b) => getYYYYMM(a) - getYYYYMM(b));
    const result: any[] = [];
    let prevRev: number | null = null;
    let prevMarg: number | null = null;

    sortedPeriods.forEach(period => {
      const data = appData.filter(
        d => d.periodo === period && isFacturable(d) && esPersonaValidaParaHeadcount(d)
      );
      const rev  = data.reduce((s, d) => s + (Number(d.ingresos) || 0), 0);
      const marg = calculateGMDirecto(data);

      result.push({
        periodoLabel:    formatPeriodLabel(period),
        ingresosDelta:   prevRev !== null  ? rev  - prevRev  : 0,
        margenDelta:     prevMarg !== null ? parseFloat((marg - prevMarg).toFixed(2)) : 0,
        ingresosTotales: rev,
        margenTotal:     parseFloat(marg.toFixed(2)),
      });
      prevRev  = rev;
      prevMarg = marg;
    });

    return result.length > 1 ? result.slice(1) : result;
  }, [appData, periodosDisponibles]);

  // ── Datos P&L para la vista financiera ───────────────────
  const buildPLData = (
    actualRev: number,
    actualCost: number,
    finInputs: {
      budgetRevenue: number;
      budgetCost: number;
      gestionCuenta: number;
      gestionTransversal: number;
      otrosCostos: number;
      opr: number;
    }
  ) => {
    const { budgetRevenue: budRev, budgetCost: budCost,
            gestionCuenta: actGC, gestionTransversal: actGT,
            otrosCostos: actOtros, opr: actOPR } = finInputs;

    const pct = (val: number, rev: number) => (rev > 0 ? (val / rev) * 100 : 0);

    const actGMDir     = actualRev  - actualCost;  const actGMDirPct     = pct(actGMDir,    actualRev);
    const budGMDir     = budRev     - budCost;      const budGMDirPct     = pct(budGMDir,    budRev);
    const actGMGest    = actGMDir   - actGC - actGT; const actGMGestPct  = pct(actGMGest,   actualRev);
    const budGMGest    = budGMDir   - actGC - actGT; const budGMGestPct  = pct(budGMGest,   budRev);
    const actGMoOtros  = actGMGest  - actOtros;     const actGMoOtrosPct = pct(actGMoOtros, actualRev);
    const budGMoOtros  = budGMGest  - actOtros;     const budGMoOtrosPct = pct(budGMoOtros, budRev);
    const actGMoOPR    = actGMoOtros - actOPR;      const actGMoOPRPct   = pct(actGMoOPR,  actualRev);
    const budGMoOPR    = budGMoOtros - actOPR;      const budGMoOPRPct   = pct(budGMoOPR,  budRev);
    const indirects    = actGC + actGT + actOtros + actOPR;

    const rows = [
      { name: '(+) Ingresos Totales (Revenue)',       budget: budRev,        actual: actualRev,    format: 'currency', type: 'normal'    },
      { name: '(-) Costos Directos (Facturables)',     budget: budCost,       actual: actualCost,   format: 'currency', type: 'normal'    },
      { name: '(=) GM Directo $',                      budget: budGMDir,      actual: actGMDir,     format: 'currency', type: 'total'     },
      { name: '(=) GM Directo %',                      budget: budGMDirPct,   actual: actGMDirPct,  format: 'percent',  type: 'highlight' },
      { name: '(-) Costos Gestión Cuenta',             budget: actGC,         actual: actGC,        format: 'currency', type: 'normal'    },
      { name: '(-) Costos Gestión Transversal',        budget: actGT,         actual: actGT,        format: 'currency', type: 'normal'    },
      { name: '(=) GM con Gestión $',                  budget: budGMGest,     actual: actGMGest,    format: 'currency', type: 'total'     },
      { name: '(=) GM con Gestión %',                  budget: budGMGestPct,  actual: actGMGestPct, format: 'percent',  type: 'normal'    },
      { name: '(-) Otros Costos',                      budget: actOtros,      actual: actOtros,     format: 'currency', type: 'normal'    },
      { name: '(=) GM con Otros Costos $',             budget: budGMoOtros,   actual: actGMoOtros,  format: 'currency', type: 'total'     },
      { name: '(=) GM con Otros Costos %',             budget: budGMoOtrosPct,actual: actGMoOtrosPct,format:'percent',  type: 'highlight' },
      { name: '(-) OPR',                               budget: actOPR,        actual: actOPR,       format: 'currency', type: 'normal'    },
      { name: '(=) GM con OPR $',                      budget: budGMoOPR,     actual: actGMoOPR,    format: 'currency', type: 'total'     },
      { name: '(=) GM con OPR %',                      budget: budGMoOPRPct,  actual: actGMoOPRPct, format: 'percent',  type: 'normal'    },
      { name: 'espacio',                               format: 'space' },
      { name: '(=) EBITDA Operativo $',                budget: budGMoOPR,     actual: actGMoOPR,    format: 'currency', type: 'ebitda'    },
      { name: '(=) Margen EBITDA %',                   budget: budGMoOPRPct,  actual: actGMoOPRPct, format: 'percent',  type: 'ebitda'    },
    ];

    const comparisonChart = [
      { name: 'Ingresos',      Presupuesto: budRev,    Actual: actualRev  },
      { name: 'Costo Directo', Presupuesto: budCost,   Actual: actualCost },
      { name: 'EBITDA',        Presupuesto: budGMoOPR, Actual: actGMoOPR  },
    ];

    const opexPie = [
      { name: 'Gestión Cuenta', value: actGC     },
      { name: 'Transversal',    value: actGT     },
      { name: 'Otros Costos',   value: actOtros  },
      { name: 'OPR',            value: actOPR    },
    ].filter(d => d.value > 0);

    return {
      rows, comparisonChart, opexPie, indirects,
      kpis: {
        actGMDirPct, budGMDirPct,
        actEBITDA: actGMoOPR, actEBITDAPct: actGMoOPRPct,
        actualRev, budgetRev: budRev,
      },
    };
  };

  return {
    // Periodos y filtros
    periodosDisponibles,
    previousPeriod,
    uniqueCOEs, uniqueRoles, uniqueSeniorities,
    // Datos procesados
    currentData, previousData, facturablesCurrent,
    globalKpiData,
    // KPIs
    kpis, globalKpis,
    // Gráficas
    distributions, historyData, newHiresHistoryData, marginTrendData, margenPorRol,
    // Personas
    top10Margenes, bottomMargenes, nuevosIngresos, proyectadosList,
    // Costos no reconocidos
    costosNoReconocidosConsolidados, costosPorNovedad,
    // Trazabilidad
    snapshotStats, periodChanges, summaryAlerts, variationData,
    // Función de construcción de P&L (se llama en la vista financiera)
    buildPLData,
  };
}
