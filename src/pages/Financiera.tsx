import { useState, useMemo, useCallback } from "react";
import { FinancieraMonth, FinancieraComputed, EditableField } from "@/types/financiera";
import { mockFinancieraData, quarterLabel } from "@/data/financieraData";
import { computeFinanciera, computeTotals } from "@/lib/financieraCalc";
import { formatCurrency, formatPercent } from "@/lib/calculations";
import { Input } from "@/components/ui/input";
import { DollarSign, TrendingUp, Calculator, BarChart3 } from "lucide-react";

type RowDef = {
  key: string;
  label: string;
  field?: EditableField;
  computed?: keyof FinancieraComputed;
  isPercent?: boolean;
  isSeparator?: boolean;
  highlight?: "positive" | "neutral";
  icon?: React.ElementType;
};

const rows: RowDef[] = [
  { key: "reconocimiento", label: "Reconocimiento", field: "reconocimiento", icon: DollarSign },
  { key: "costosDirectos", label: "Costos Directos", field: "costosDirectos" },
  { key: "gmDirecto", label: "GM Directo $", computed: "gmDirecto", highlight: "positive", icon: TrendingUp },
  { key: "gmDirectoPct", label: "GM Directo %", computed: "gmDirectoPct", isPercent: true },
  { key: "costosGestion", label: "Costos Gestión", field: "costosGestion", icon: Calculator },
  { key: "gmConGestion", label: "GM con Gestión $", computed: "gmConGestion", highlight: "positive" },
  { key: "gmConGestionPct", label: "GM con Gestión %", computed: "gmConGestionPct", isPercent: true },
  { key: "otrosCostos", label: "Otros Costos", field: "otrosCostos" },
  { key: "gmConOtros", label: "GM con Otros $", computed: "gmConOtros", highlight: "positive", icon: BarChart3 },
  { key: "gmConOtrosPct", label: "GM con Otros %", computed: "gmConOtrosPct", isPercent: true },
];

function formatNum(value: number): string {
  return new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

const Financiera = () => {
  const [data, setData] = useState<FinancieraMonth[]>(mockFinancieraData);
  const [editingCell, setEditingCell] = useState<{ monthIdx: number; field: EditableField } | null>(null);
  const [editValue, setEditValue] = useState("");

  const computed = useMemo(() => data.map(computeFinanciera), [data]);
  const totals = useMemo(() => computeTotals(computed), [computed]);

  const handleStartEdit = useCallback((monthIdx: number, field: EditableField, currentValue: number) => {
    setEditingCell({ monthIdx, field });
    setEditValue(currentValue.toString());
  }, []);

  const handleSaveEdit = useCallback(() => {
    if (!editingCell) return;
    const numVal = parseFloat(editValue.replace(/,/g, "")) || 0;
    setData((prev) => {
      const next = [...prev];
      next[editingCell.monthIdx] = { ...next[editingCell.monthIdx], [editingCell.field]: numVal };
      return next;
    });
    setEditingCell(null);
  }, [editingCell, editValue]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSaveEdit();
    if (e.key === "Escape") setEditingCell(null);
  }, [handleSaveEdit]);

  const getCellValue = (row: RowDef, monthData: FinancieraComputed): number => {
    if (row.field) return monthData[row.field];
    if (row.computed) return monthData[row.computed] as number;
    return 0;
  };

  const getRowClass = (row: RowDef): string => {
    if (row.computed && !row.isPercent) return "bg-muted/30 font-semibold";
    if (row.isPercent) return "text-muted-foreground italic";
    return "";
  };

  const getValueClass = (row: RowDef, value: number): string => {
    if (row.isPercent) return "text-muted-foreground";
    if (row.computed) {
      if (value > 0) return "text-success";
      if (value < 0) return "text-destructive";
    }
    return "text-foreground";
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          Dashboard Financiera
        </h1>
        <p className="text-sm text-muted-foreground">
          Comparativo mensual: reconocimientos, costos directos, gestión y otros. Haz clic en los valores editables para simular escenarios.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Reconocimiento Total", value: formatNum(totals.reconocimiento), icon: DollarSign },
          { label: "GM Directo Total", value: formatNum(totals.gmDirecto), icon: TrendingUp, pct: formatPercent(totals.gmDirectoPct) },
          { label: "GM con Gestión Total", value: formatNum(totals.gmConGestion), icon: Calculator, pct: formatPercent(totals.gmConGestionPct) },
          { label: "GM con Otros Total", value: formatNum(totals.gmConOtros), icon: BarChart3, pct: formatPercent(totals.gmConOtrosPct) },
        ].map((kpi) => (
          <div key={kpi.label} className="kpi-card">
            <div className="flex items-center justify-between">
              <span className="kpi-label">{kpi.label}</span>
              <kpi.icon className="h-4 w-4 text-accent" />
            </div>
            <p className="kpi-value mt-2">${kpi.value}</p>
            {kpi.pct && <p className="text-xs text-muted-foreground mt-0.5">{kpi.pct}</p>}
          </div>
        ))}
      </div>

      {/* Main comparison table */}
      <div className="dashboard-section overflow-x-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Financiera — {quarterLabel}
          </h2>
          <span className="text-xs text-muted-foreground">Haz clic en una celda para editar</span>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b-2 border-border">
              <th className="text-left py-3 px-4 font-semibold text-foreground min-w-[180px]">Valores</th>
              {computed.map((m) => (
                <th key={m.month} className="text-right py-3 px-4 font-semibold text-foreground min-w-[120px]">
                  {m.label}
                </th>
              ))}
              <th className="text-right py-3 px-4 font-bold text-foreground bg-muted/40 min-w-[120px]">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className={`border-b border-border/50 ${getRowClass(row)} transition-colors hover:bg-muted/20`}>
                <td className="py-2.5 px-4 flex items-center gap-2">
                  {row.icon && <row.icon className="h-3.5 w-3.5 text-accent" />}
                  <span className="text-sm">{row.label}</span>
                </td>
                {computed.map((m, idx) => {
                  const value = getCellValue(row, m);
                  const isEditing = editingCell?.monthIdx === idx && editingCell?.field === row.field;
                  const isEditable = !!row.field;

                  return (
                    <td key={m.month} className="text-right py-2.5 px-4">
                      {isEditing ? (
                        <Input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={handleSaveEdit}
                          onKeyDown={handleKeyDown}
                          className="h-7 w-28 ml-auto text-right text-sm"
                          autoFocus
                        />
                      ) : (
                        <span
                          className={`${getValueClass(row, value)} ${isEditable ? "cursor-pointer hover:bg-accent/10 px-2 py-1 rounded transition-colors border border-transparent hover:border-accent/30" : ""}`}
                          onClick={() => isEditable && handleStartEdit(idx, row.field!, value)}
                        >
                          {row.isPercent ? formatPercent(value) : formatNum(value)}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className={`text-right py-2.5 px-4 bg-muted/40 font-semibold ${getValueClass(row, getCellValue(row, totals))}`}>
                  {row.isPercent ? formatPercent(getCellValue(row, totals)) : formatNum(getCellValue(row, totals))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Financiera;
