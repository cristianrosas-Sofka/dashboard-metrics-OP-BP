import { mockPeople, mockFinancialRecords, mockMonthlyTrends } from "@/data/mockData";
import { formatCurrency, formatPercent } from "@/lib/calculations";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

export function MarginAnalysisTab() {
  // Margin by person (operating only, latest month)
  const personMargins = mockPeople
    .filter((p) => p.status === "Operando")
    .map((p) => {
      const records = mockFinancialRecords.filter((r) => r.personId === p.id && !r.projected);
      const totalMargin = records.reduce((sum, r) => sum + r.margin, 0);
      const totalRevenue = records.reduce((sum, r) => sum + r.revenue, 0);
      return {
        name: p.fullName.split(" ").slice(0, 2).join(" "),
        fullName: p.fullName,
        role: p.role,
        margin: totalMargin,
        marginPct: totalRevenue > 0 ? (totalMargin / totalRevenue) * 100 : 0,
      };
    })
    .sort((a, b) => b.margin - a.margin);

  const top5 = personMargins.slice(0, 5);
  const bottom5 = personMargins.slice(-5).reverse();

  // Margin by role
  const roleMargins = Object.entries(
    mockFinancialRecords
      .filter((r) => !r.projected)
      .reduce((acc, r) => {
        const person = mockPeople.find((p) => p.id === r.personId);
        if (person) {
          const role = person.role;
          acc[role] = (acc[role] || 0) + r.margin;
        }
        return acc;
      }, {} as Record<string, number>)
  ).map(([role, margin]) => ({ role, margin }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Margin by Role */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Margen por Rol</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={roleMargins} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <YAxis type="category" dataKey="role" tick={{ fontSize: 10 }} width={130} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <Bar dataKey="margin" fill="hsl(213, 56%, 24%)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Margin trend */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Tendencia de Margen</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={mockMonthlyTrends}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <Line type="monotone" dataKey="margin" stroke="hsl(152, 60%, 40%)" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Top 5 */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">🔝 Top 5 Mayor Margen</h3>
          <div className="space-y-3">
            {top5.map((p, i) => (
              <div key={p.fullName} className="flex items-center justify-between rounded-md border px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{p.fullName}</p>
                    <p className="text-xs text-muted-foreground">{p.role}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-success">{formatCurrency(p.margin)}</p>
                  <p className="text-xs text-muted-foreground">{formatPercent(p.marginPct)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom 5 */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">⚠️ Top 5 Menor Margen</h3>
          <div className="space-y-3">
            {bottom5.map((p, i) => (
              <div key={p.fullName} className="flex items-center justify-between rounded-md border px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{p.fullName}</p>
                    <p className="text-xs text-muted-foreground">{p.role}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-destructive">{formatCurrency(p.margin)}</p>
                  <p className="text-xs text-muted-foreground">{formatPercent(p.marginPct)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full table */}
      <div className="dashboard-section">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Margen por Persona (Detalle)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="pb-2 font-medium text-muted-foreground">Nombre</th>
                <th className="pb-2 font-medium text-muted-foreground">Rol</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Margen</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Margen %</th>
              </tr>
            </thead>
            <tbody>
              {personMargins.map((p) => (
                <tr key={p.fullName} className="border-b last:border-0">
                  <td className="py-2 font-medium">{p.fullName}</td>
                  <td className="py-2 text-muted-foreground">{p.role}</td>
                  <td className="py-2 text-right font-semibold">{formatCurrency(p.margin)}</td>
                  <td className="py-2 text-right text-muted-foreground">{formatPercent(p.marginPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
