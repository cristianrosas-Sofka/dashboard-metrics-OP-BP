export interface Person {
  id: string;
  fullName: string;
  role: string;
  seniority: string;
  coe: string;
  status: "Proyectado" | "Operando";
  startDate: string;
  endDate?: string;
}

export interface FinancialRecord {
  id: string;
  personId: string;
  date: string;
  hoursWorked: number;
  recognizedHours: number;
  nonRecognizedHours: number;
  nonRecognitionType?: string;
  hourlyRate: number;
  revenue: number;
  cost: number;
  margin: number;
  projected: boolean;
}

export interface KPIData {
  totalRevenue: number;
  totalMargin: number;
  marginPercent: number;
  totalRecognizedCost: number;
  totalNonRecognizedCost: number;
  activePeopleCount: number;
  projectedPeopleCount: number;
  newJoiners: number;
}

export interface FilterState {
  dateRange: { from: string; to: string };
  coe: string;
  role: string;
  seniority: string;
  personName: string;
  status: string;
}

export interface MonthlyTrend {
  month: string;
  headcount: number;
  newJoiners: number;
  revenue: number;
  margin: number;
}

export interface WeeklyChange {
  week: string;
  revenue: number;
  revenueDelta: number;
  margin: number;
  marginDelta: number;
  attribution: string;
}
