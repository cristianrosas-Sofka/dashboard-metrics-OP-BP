export interface FinancieraMonth {
  month: string; // e.g. "2026-01"
  label: string; // e.g. "2026-01"
  reconocimiento: number;
  costosDirectos: number;
  costosGestion: number;
  otrosCostos: number;
}

// Computed fields derived from the editable ones
export interface FinancieraComputed extends FinancieraMonth {
  gmDirecto: number;       // reconocimiento - costosDirectos
  gmDirectoPct: number;    // gmDirecto / reconocimiento * 100
  gmConGestion: number;    // gmDirecto - costosGestion
  gmConGestionPct: number; // gmConGestion / reconocimiento * 100
  gmConOtros: number;      // gmConGestion - otrosCostos
  gmConOtrosPct: number;   // gmConOtros / reconocimiento * 100
}

export type EditableField = "reconocimiento" | "costosDirectos" | "costosGestion" | "otrosCostos";

export interface ScenarioProfile {
  id: string;
  name: string;
  action: "add" | "remove";
  monthStart: string;
  monthlyCost: number;
  monthlyRevenue: number;
}
