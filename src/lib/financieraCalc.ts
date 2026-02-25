import { FinancieraMonth, FinancieraComputed } from "@/types/financiera";

export function computeFinanciera(data: FinancieraMonth): FinancieraComputed {
  const gmDirecto = data.reconocimiento - data.costosDirectos;
  const gmDirectoPct = data.reconocimiento > 0 ? (gmDirecto / data.reconocimiento) * 100 : 0;
  const gmConGestion = gmDirecto - data.costosGestion;
  const gmConGestionPct = data.reconocimiento > 0 ? (gmConGestion / data.reconocimiento) * 100 : 0;
  const gmConOtros = gmConGestion - data.otrosCostos;
  const gmConOtrosPct = data.reconocimiento > 0 ? (gmConOtros / data.reconocimiento) * 100 : 0;

  return {
    ...data,
    gmDirecto,
    gmDirectoPct,
    gmConGestion,
    gmConGestionPct,
    gmConOtros,
    gmConOtrosPct,
  };
}

export function computeTotals(months: FinancieraComputed[]): FinancieraComputed {
  const totals: FinancieraMonth = {
    month: "total",
    label: "Total",
    reconocimiento: months.reduce((s, m) => s + m.reconocimiento, 0),
    costosDirectos: months.reduce((s, m) => s + m.costosDirectos, 0),
    costosGestion: months.reduce((s, m) => s + m.costosGestion, 0),
    otrosCostos: months.reduce((s, m) => s + m.otrosCostos, 0),
  };
  return computeFinanciera(totals);
}
