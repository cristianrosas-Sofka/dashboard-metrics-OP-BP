import { DollarSign, TrendingUp, Calculator, FileSpreadsheet } from "lucide-react";

const Financiera = () => {
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">
          Dashboard Financiera
        </h1>
        <p className="text-sm text-muted-foreground">
          Análisis comparativo mensual: reconocimientos, gastos facturables, gestión de cuenta, transversales y otros.
        </p>
      </div>

      {/* Placeholder cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: DollarSign, label: "Gastos Facturables", desc: "Comparativo mensual" },
          { icon: Calculator, label: "Gestión Cuenta", desc: "Gastos administrativos" },
          { icon: TrendingUp, label: "Transversales", desc: "Gastos compartidos" },
          { icon: FileSpreadsheet, label: "Otros Gastos", desc: "Categorías adicionales" },
        ].map((item, i) => (
          <div key={i} className="kpi-card flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <item.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="kpi-label">{item.label}</p>
              <p className="text-lg font-semibold text-foreground mt-0.5">—</p>
              <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Placeholder content area */}
      <div className="dashboard-section flex flex-col items-center justify-center min-h-[400px] text-center">
        <FileSpreadsheet className="h-16 w-16 text-muted-foreground/30 mb-4" />
        <h2 className="text-lg font-semibold text-foreground">
          Próximamente
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mt-2">
          Aquí se mostrarán los cálculos comparativos entre meses, incluyendo reconocimientos,
          gastos de facturables, gestión de cuenta, transversales y otros.
          Los datos se podrán editar en la plataforma y comparar con el archivo de Métricas.
        </p>
      </div>
    </div>
  );
};

export default Financiera;
