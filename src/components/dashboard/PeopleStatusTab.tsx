import { mockMonthlyTrends, mockPeople } from "@/data/mockData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";

const COLORS = [
  "hsl(213, 56%, 24%)",
  "hsl(207, 90%, 54%)",
  "hsl(152, 60%, 40%)",
  "hsl(38, 92%, 50%)",
  "hsl(0, 72%, 51%)",
  "hsl(215, 14%, 46%)",
];

export function PeopleStatusTab() {
  const coeDistribution = Object.entries(
    mockPeople.filter(p => p.status === "Operando").reduce((acc, p) => {
      acc[p.coe] = (acc[p.coe] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name, value }));

  const roleDistribution = Object.entries(
    mockPeople.filter(p => p.status === "Operando").reduce((acc, p) => {
      acc[p.role] = (acc[p.role] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name, value }));

  const seniorityDistribution = Object.entries(
    mockPeople.reduce((acc, p) => {
      acc[p.seniority] = (acc[p.seniority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Headcount trend */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Headcount Mensual</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={mockMonthlyTrends}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="headcount" stroke="hsl(213, 56%, 24%)" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* New joiners */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Nuevos Ingresos por Mes</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={mockMonthlyTrends}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 20%, 90%)" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="newJoiners" fill="hsl(207, 90%, 54%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* COE distribution */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Distribución por COE</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={coeDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                {coeDistribution.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {coeDistribution.map((d, i) => (
              <span key={d.name} className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                {d.name} ({d.value})
              </span>
            ))}
          </div>
        </div>

        {/* Role distribution */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Distribución por Rol</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={roleDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                {roleDistribution.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {roleDistribution.map((d, i) => (
              <span key={d.name} className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                {d.name} ({d.value})
              </span>
            ))}
          </div>
        </div>

        {/* Seniority distribution */}
        <div className="dashboard-section">
          <h3 className="mb-4 text-sm font-semibold text-foreground">Distribución por Seniority</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={seniorityDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                {seniorityDistribution.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap gap-2">
            {seniorityDistribution.map((d, i) => (
              <span key={d.name} className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                {d.name} ({d.value})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Upcoming joiners table */}
      <div className="dashboard-section">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Próximos Ingresos</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="pb-2 font-medium text-muted-foreground">Nombre</th>
                <th className="pb-2 font-medium text-muted-foreground">Rol</th>
                <th className="pb-2 font-medium text-muted-foreground">COE</th>
                <th className="pb-2 font-medium text-muted-foreground">Fecha Inicio</th>
              </tr>
            </thead>
            <tbody>
              {mockPeople.filter(p => p.status === "Proyectado").map(p => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="py-2 font-medium">{p.fullName}</td>
                  <td className="py-2 text-muted-foreground">{p.role}</td>
                  <td className="py-2 text-muted-foreground">{p.coe}</td>
                  <td className="py-2 text-muted-foreground">{p.startDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
