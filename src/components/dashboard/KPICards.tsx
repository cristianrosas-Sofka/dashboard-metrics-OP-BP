import { KPIData } from "@/types/dashboard";
import { formatCurrency, formatPercent } from "@/lib/calculations";
import { DollarSign, TrendingUp, Users, UserPlus, BarChart3, AlertTriangle, Target, UserCheck } from "lucide-react";

interface KPICardsProps {
  data: KPIData;
}

const cards = [
  { key: "totalRevenue" as const, label: "Ingresos Totales", icon: DollarSign, format: "currency" },
  { key: "totalMargin" as const, label: "Margen Total", icon: TrendingUp, format: "currency" },
  { key: "marginPercent" as const, label: "Margen %", icon: BarChart3, format: "percent" },
  { key: "totalRecognizedCost" as const, label: "Costo Reconocido", icon: Target, format: "currency" },
  { key: "totalNonRecognizedCost" as const, label: "Costo No Reconocido", icon: AlertTriangle, format: "currency" },
  { key: "activePeopleCount" as const, label: "Personal Activo", icon: UserCheck, format: "number" },
  { key: "projectedPeopleCount" as const, label: "Personal Proyectado", icon: Users, format: "number" },
  { key: "newJoiners" as const, label: "Nuevos Ingresos", icon: UserPlus, format: "number" },
];

export function KPICards({ data }: KPICardsProps) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {cards.map((card, i) => {
        const Icon = card.icon;
        const value = data[card.key];
        const formatted =
          card.format === "currency"
            ? formatCurrency(value)
            : card.format === "percent"
            ? formatPercent(value)
            : value.toString();

        return (
          <div
            key={card.key}
            className="kpi-card animate-fade-in"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-center justify-between">
              <span className="kpi-label">{card.label}</span>
              <Icon className="h-4 w-4 text-accent" />
            </div>
            <p className="kpi-value mt-2">{formatted}</p>
          </div>
        );
      })}
    </div>
  );
}
