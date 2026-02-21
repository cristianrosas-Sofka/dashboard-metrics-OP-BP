import { mockFinancialRecords, mockPeople } from "@/data/mockData";
import { formatCurrency } from "@/lib/calculations";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = [
  "hsl(213, 56%, 24%)",
  "hsl(207, 90%, 54%)",
  "hsl(38, 92%, 50%)",
  "hsl(0, 72%, 51%)",
  "hsl(152, 60%, 40%)",
];

export function NonRecognizedTab() {
  const nonRecRecords = mockFinancialRecords.filter(
    (r) => r.nonRecognizedHours > 0 && !r.projected
  );

  // By type
  const byType = Object.entries(
    nonRecRecords.reduce((acc, r) => {
      const type = r.nonRecognitionType || "Sin clasificar";
      if (!acc[type]) acc[type] = { hours: 0, cost: 0 };
      acc[type].hours += r.nonRecognizedHours;
      acc[type].cost += r.nonRecognizedHours * r.hourlyRate;
      return acc;
    }, {} as Record<string, { hours: number; cost: number }>)
  ).map(([type, data]) => ({ type, ...data }));

  // By person
  const byPerson = nonRecRecords.map((r) => {
    const person = mockPeople.find((p) => p.id === r.personId);
    return {
      name: person?.fullName.split(" ").slice(0, 2).join(" ") || "N/A",
      fullName: person?.fullName || "N/A",
      hours: r.nonRecognizedHours,
      cost: r.nonRecognizedHours > 0 ? r.nonRecognizedHours * r.hourlyRate : r.hourlyRate,
      type: r.nonRecognitionType || "N/A",
      date: r.date,
    };
  });

  const totalNonRecCost = byType.reduce((sum, t) => sum + t.cost, 0);
  const totalNonRecHours = byType.reduce((sum, t) => sum + t.hours, 0);

  const pieData = byType.map((t) => ({ name: t.type, value: t.cost }));

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <div className="kpi-card">
          <span className="kpi-label">Total Horas No Reconocidas</span>
          <p className="kpi-value mt-2">{totalNonRecHours}h</p>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Impacto en Costo Total</span>
          <p className="kpi-value mt-2 text-destructive">{formatCurrency(totalNonRecCost)}</p>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Tipos de No Reconocimiento</span>
          <p className="kpi-value mt-2">{byType.length}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Cost by type bar */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Impacto por Tipo</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byType}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis dataKey="type" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <Bar dataKey="cost" fill="hsl(0, 72%, 51%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Distribución de Costo por Tipo</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                {pieData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {pieData.map((d, i) => (
              <span key={d.name} className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                {d.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Detail table */}
      <div className="dashboard-section">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Detalle por Persona</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="pb-2 font-medium text-muted-foreground">Nombre</th>
                <th className="pb-2 font-medium text-muted-foreground">Periodo</th>
                <th className="pb-2 font-medium text-muted-foreground">Tipo</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Horas</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Costo Impacto</th>
              </tr>
            </thead>
            <tbody>
              {byPerson.map((p, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="py-2 font-medium">{p.fullName}</td>
                  <td className="py-2 text-muted-foreground">{p.date}</td>
                  <td className="py-2 text-muted-foreground">{p.type}</td>
                  <td className="py-2 text-right">{p.hours}h</td>
                  <td className="py-2 text-right font-semibold text-destructive">{formatCurrency(p.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
