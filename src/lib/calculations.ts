import { Person, FinancialRecord, KPIData, FilterState } from "@/types/dashboard";

export function computeKPIs(
  people: Person[],
  records: FinancialRecord[],
  filters: FilterState
): KPIData {
  const filtered = applyFilters(people, records, filters);
  const activePeople = people.filter((p) => p.status === "Operando");
  const projectedPeople = people.filter((p) => p.status === "Proyectado");

  const totalRevenue = filtered.reduce((sum, r) => sum + r.revenue, 0);
  const totalRecognizedCost = filtered.reduce((sum, r) => sum + r.cost, 0);
  const totalMargin = filtered.reduce((sum, r) => sum + r.margin, 0);
  const marginPercent = totalRevenue > 0 ? (totalMargin / totalRevenue) * 100 : 0;

  const totalNonRecognizedCost = filtered.reduce((sum, r) => {
    const nrHours = r.nonRecognizedHours;
    return sum + (nrHours > 0 ? nrHours * r.hourlyRate : 0);
  }, 0);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const newJoiners = people.filter(
    (p) => p.startDate.slice(0, 7) === currentMonth
  ).length;

  return {
    totalRevenue,
    totalMargin,
    marginPercent,
    totalRecognizedCost,
    totalNonRecognizedCost,
    activePeopleCount: activePeople.length,
    projectedPeopleCount: projectedPeople.length,
    newJoiners,
  };
}

export function applyFilters(
  people: Person[],
  records: FinancialRecord[],
  filters: FilterState
): FinancialRecord[] {
  let filteredPeopleIds = people.map((p) => p.id);

  if (filters.coe && filters.coe !== "Todos") {
    filteredPeopleIds = people
      .filter((p) => p.coe === filters.coe)
      .map((p) => p.id);
  }
  if (filters.role && filters.role !== "Todos") {
    filteredPeopleIds = filteredPeopleIds.filter((id) => {
      const p = people.find((pp) => pp.id === id);
      return p?.role === filters.role;
    });
  }
  if (filters.seniority && filters.seniority !== "Todos") {
    filteredPeopleIds = filteredPeopleIds.filter((id) => {
      const p = people.find((pp) => pp.id === id);
      return p?.seniority === filters.seniority;
    });
  }
  if (filters.personName) {
    filteredPeopleIds = filteredPeopleIds.filter((id) => {
      const p = people.find((pp) => pp.id === id);
      return p?.fullName.toLowerCase().includes(filters.personName.toLowerCase());
    });
  }
  if (filters.status && filters.status !== "Todos") {
    filteredPeopleIds = filteredPeopleIds.filter((id) => {
      const p = people.find((pp) => pp.id === id);
      return p?.status === filters.status;
    });
  }

  return records.filter((r) => filteredPeopleIds.includes(r.personId));
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}
