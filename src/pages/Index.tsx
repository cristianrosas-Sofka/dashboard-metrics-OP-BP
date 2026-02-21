import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KPICards } from "@/components/dashboard/KPICards";
import { FilterBar } from "@/components/dashboard/FilterBar";
import { PeopleStatusTab } from "@/components/dashboard/PeopleStatusTab";
import { MarginAnalysisTab } from "@/components/dashboard/MarginAnalysisTab";
import { WeeklyChangesTab } from "@/components/dashboard/WeeklyChangesTab";
import { NonRecognizedTab } from "@/components/dashboard/NonRecognizedTab";
import { mockPeople, mockFinancialRecords } from "@/data/mockData";
import { computeKPIs } from "@/lib/calculations";
import { FilterState } from "@/types/dashboard";
import { BarChart3, Users, TrendingUp, Clock, AlertTriangle } from "lucide-react";

const defaultFilters: FilterState = {
  dateRange: { from: "2026-01", to: "2026-02" },
  coe: "Todos",
  role: "Todos",
  seniority: "Todos",
  personName: "",
  status: "Todos",
};

export default function Index() {
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const kpis = computeKPIs(mockPeople, mockFinancialRecords, filters);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <BarChart3 className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Panel de Métricas</h1>
              <p className="text-xs text-muted-foreground">Seguimiento Financiero y Operativo</p>
            </div>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
            Admin
          </span>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <KPICards data={kpis} />
        <FilterBar filters={filters} onChange={setFilters} />

        <Tabs defaultValue="people" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="people" className="gap-1.5 text-xs">
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Estado del Personal</span>
              <span className="sm:hidden">Personal</span>
            </TabsTrigger>
            <TabsTrigger value="margin" className="gap-1.5 text-xs">
              <TrendingUp className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Margen e Ingresos</span>
              <span className="sm:hidden">Margen</span>
            </TabsTrigger>
            <TabsTrigger value="weekly" className="gap-1.5 text-xs">
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cambios Semanales</span>
              <span className="sm:hidden">Semanal</span>
            </TabsTrigger>
            <TabsTrigger value="nonrec" className="gap-1.5 text-xs">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Costos No Reconocidos</span>
              <span className="sm:hidden">No Rec.</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="people">
            <PeopleStatusTab />
          </TabsContent>
          <TabsContent value="margin">
            <MarginAnalysisTab />
          </TabsContent>
          <TabsContent value="weekly">
            <WeeklyChangesTab />
          </TabsContent>
          <TabsContent value="nonrec">
            <NonRecognizedTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
