import { mockWeeklyChanges } from "@/data/mockData";
import { formatCurrency } from "@/lib/calculations";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function WeeklyChangesTab() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Revenue delta */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Variación Semanal de Ingresos</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={mockWeeklyChanges}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis dataKey="week" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <ReferenceLine y={0} stroke="hsl(215, 14%, 46%)" />
              <Bar
                dataKey="revenueDelta"
                fill="hsl(207, 90%, 54%)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Margin delta */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Variación Semanal de Margen</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={mockWeeklyChanges}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis dataKey="week" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <ReferenceLine y={0} stroke="hsl(215, 14%, 46%)" />
              <Bar
                dataKey="marginDelta"
                fill="hsl(152, 60%, 40%)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Weekly detail table */}
      <div className="dashboard-section">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Detalle Semanal</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="pb-2 font-medium text-muted-foreground">Semana</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Ingresos</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Δ Ingresos</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Margen</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Δ Margen</th>
                <th className="pb-2 font-medium text-muted-foreground">Atribución</th>
              </tr>
            </thead>
            <tbody>
              {mockWeeklyChanges.map((w) => (
                <tr key={w.week} className="border-b last:border-0">
                  <td className="py-3 font-medium">{w.week}</td>
                  <td className="py-3 text-right">{formatCurrency(w.revenue)}</td>
                  <td className="py-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      {w.revenueDelta > 0 ? (
                        <TrendingUp className="h-3 w-3 text-success" />
                      ) : w.revenueDelta < 0 ? (
                        <TrendingDown className="h-3 w-3 text-destructive" />
                      ) : (
                        <Minus className="h-3 w-3 text-muted-foreground" />
                      )}
                      <span className={w.revenueDelta > 0 ? "text-success font-semibold" : w.revenueDelta < 0 ? "text-destructive font-semibold" : "text-muted-foreground"}>
                        {formatCurrency(w.revenueDelta)}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 text-right">{formatCurrency(w.margin)}</td>
                  <td className="py-3 text-right">
                    <span className="inline-flex items-center gap-1">
                      {w.marginDelta > 0 ? (
                        <TrendingUp className="h-3 w-3 text-success" />
                      ) : w.marginDelta < 0 ? (
                        <TrendingDown className="h-3 w-3 text-destructive" />
                      ) : (
                        <Minus className="h-3 w-3 text-muted-foreground" />
                      )}
                      <span className={w.marginDelta > 0 ? "text-success font-semibold" : w.marginDelta < 0 ? "text-destructive font-semibold" : "text-muted-foreground"}>
                        {formatCurrency(w.marginDelta)}
                      </span>
                    </span>
                  </td>
                  <td className="py-3">
                    <Badge variant="secondary" className="text-xs">
                      {w.attribution}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
