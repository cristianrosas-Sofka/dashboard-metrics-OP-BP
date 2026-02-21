import { Person, FinancialRecord, MonthlyTrend, WeeklyChange } from "@/types/dashboard";

export const mockPeople: Person[] = [
  { id: "1", fullName: "María García López", role: "Desarrollador Senior", seniority: "Senior", coe: "Tecnología", status: "Operando", startDate: "2023-01-15" },
  { id: "2", fullName: "Carlos Rodríguez Pérez", role: "Analista de Datos", seniority: "Mid", coe: "Data", status: "Operando", startDate: "2023-03-01" },
  { id: "3", fullName: "Ana Martínez Silva", role: "Gerente de Proyecto", seniority: "Senior", coe: "PMO", status: "Operando", startDate: "2022-06-01" },
  { id: "4", fullName: "José Hernández Ruiz", role: "Diseñador UX", seniority: "Junior", coe: "Diseño", status: "Operando", startDate: "2024-01-10" },
  { id: "5", fullName: "Laura Sánchez Torres", role: "Desarrollador Frontend", seniority: "Mid", coe: "Tecnología", status: "Operando", startDate: "2023-08-15" },
  { id: "6", fullName: "Pedro Díaz Moreno", role: "Desarrollador Backend", seniority: "Senior", coe: "Tecnología", status: "Operando", startDate: "2022-11-01" },
  { id: "7", fullName: "Sofía López Castillo", role: "QA Engineer", seniority: "Mid", coe: "Calidad", status: "Operando", startDate: "2023-05-20" },
  { id: "8", fullName: "Diego Fernández Vega", role: "DevOps Engineer", seniority: "Senior", coe: "Infraestructura", status: "Operando", startDate: "2023-02-01" },
  { id: "9", fullName: "Valentina Romero Gil", role: "Analista de Datos", seniority: "Junior", coe: "Data", status: "Proyectado", startDate: "2026-03-01" },
  { id: "10", fullName: "Andrés Jiménez Mora", role: "Desarrollador Senior", seniority: "Senior", coe: "Tecnología", status: "Proyectado", startDate: "2026-04-01" },
  { id: "11", fullName: "Camila Vargas Reyes", role: "Diseñador UX", seniority: "Mid", coe: "Diseño", status: "Operando", startDate: "2024-11-15" },
  { id: "12", fullName: "Felipe Ortega Luna", role: "Gerente de Proyecto", seniority: "Senior", coe: "PMO", status: "Operando", startDate: "2024-02-01" },
];

export const mockFinancialRecords: FinancialRecord[] = [
  // Jan 2026
  { id: "r1", personId: "1", date: "2026-01", hoursWorked: 168, recognizedHours: 160, nonRecognizedHours: 8, nonRecognitionType: "Vacaciones", hourlyRate: 85, revenue: 14280, cost: 10200, margin: 4080, projected: false },
  { id: "r2", personId: "2", date: "2026-01", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 65, revenue: 10920, cost: 7800, margin: 3120, projected: false },
  { id: "r3", personId: "3", date: "2026-01", hoursWorked: 160, recognizedHours: 152, nonRecognizedHours: 8, nonRecognitionType: "Licencia médica", hourlyRate: 95, revenue: 15200, cost: 11400, margin: 3800, projected: false },
  { id: "r4", personId: "4", date: "2026-01", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 50, revenue: 8400, cost: 6000, margin: 2400, projected: false },
  { id: "r5", personId: "5", date: "2026-01", hoursWorked: 168, recognizedHours: 160, nonRecognizedHours: 8, nonRecognitionType: "Horas no reconocidas", hourlyRate: 70, revenue: 11760, cost: 8400, margin: 3360, projected: false },
  { id: "r6", personId: "6", date: "2026-01", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 90, revenue: 15120, cost: 10800, margin: 4320, projected: false },
  { id: "r7", personId: "7", date: "2026-01", hoursWorked: 168, recognizedHours: 160, nonRecognizedHours: 8, nonRecognitionType: "Capacitación", hourlyRate: 60, revenue: 10080, cost: 7200, margin: 2880, projected: false },
  { id: "r8", personId: "8", date: "2026-01", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 88, revenue: 14784, cost: 10560, margin: 4224, projected: false },
  { id: "r9", personId: "11", date: "2026-01", hoursWorked: 168, recognizedHours: 160, nonRecognizedHours: 8, nonRecognitionType: "Vacaciones", hourlyRate: 65, revenue: 10920, cost: 7800, margin: 3120, projected: false },
  { id: "r10", personId: "12", date: "2026-01", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 92, revenue: 15456, cost: 11040, margin: 4416, projected: false },
  // Feb 2026
  { id: "r11", personId: "1", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 85, revenue: 13600, cost: 10200, margin: 3400, projected: false },
  { id: "r12", personId: "2", date: "2026-02", hoursWorked: 160, recognizedHours: 152, nonRecognizedHours: 8, nonRecognitionType: "Licencia médica", hourlyRate: 65, revenue: 10400, cost: 7800, margin: 2600, projected: false },
  { id: "r13", personId: "3", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 95, revenue: 15200, cost: 11400, margin: 3800, projected: false },
  { id: "r14", personId: "4", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 50, revenue: 8000, cost: 6000, margin: 2000, projected: false },
  { id: "r15", personId: "5", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 70, revenue: 11200, cost: 8400, margin: 2800, projected: false },
  { id: "r16", personId: "6", date: "2026-02", hoursWorked: 160, recognizedHours: 152, nonRecognizedHours: 8, nonRecognitionType: "Vacaciones", hourlyRate: 90, revenue: 14400, cost: 10800, margin: 3600, projected: false },
  { id: "r17", personId: "7", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 60, revenue: 9600, cost: 7200, margin: 2400, projected: false },
  { id: "r18", personId: "8", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 88, revenue: 14080, cost: 10560, margin: 3520, projected: false },
  { id: "r19", personId: "11", date: "2026-02", hoursWorked: 160, recognizedHours: 160, nonRecognizedHours: 0, hourlyRate: 65, revenue: 10400, cost: 7800, margin: 2600, projected: false },
  { id: "r20", personId: "12", date: "2026-02", hoursWorked: 160, recognizedHours: 152, nonRecognizedHours: 8, nonRecognitionType: "Horas extra", hourlyRate: 92, revenue: 14720, cost: 11040, margin: 3680, projected: false },
  // Projected
  { id: "r21", personId: "9", date: "2026-03", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 55, revenue: 9240, cost: 6600, margin: 2640, projected: true },
  { id: "r22", personId: "10", date: "2026-04", hoursWorked: 168, recognizedHours: 168, nonRecognizedHours: 0, hourlyRate: 85, revenue: 14280, cost: 10200, margin: 4080, projected: true },
];

export const mockMonthlyTrends: MonthlyTrend[] = [
  { month: "Sep 2025", headcount: 7, newJoiners: 0, revenue: 78000, margin: 22000 },
  { month: "Oct 2025", headcount: 8, newJoiners: 1, revenue: 85000, margin: 24500 },
  { month: "Nov 2025", headcount: 9, newJoiners: 1, revenue: 92000, margin: 26800 },
  { month: "Dic 2025", headcount: 10, newJoiners: 1, revenue: 98000, margin: 28000 },
  { month: "Ene 2026", headcount: 10, newJoiners: 0, revenue: 126920, margin: 35720 },
  { month: "Feb 2026", headcount: 10, newJoiners: 0, revenue: 121600, margin: 30400 },
];

export const mockWeeklyChanges: WeeklyChange[] = [
  { week: "Sem 1 - Ene", revenue: 31500, revenueDelta: 0, margin: 8900, marginDelta: 0, attribution: "Línea base" },
  { week: "Sem 2 - Ene", revenue: 32200, revenueDelta: 700, margin: 9100, marginDelta: 200, attribution: "Horas extra" },
  { week: "Sem 3 - Ene", revenue: 30800, revenueDelta: -1400, margin: 8200, marginDelta: -900, attribution: "Vacaciones" },
  { week: "Sem 4 - Ene", revenue: 32420, revenueDelta: 1620, margin: 9520, marginDelta: 1320, attribution: "Nueva contratación" },
  { week: "Sem 1 - Feb", revenue: 30200, revenueDelta: -2220, margin: 7400, marginDelta: -2120, attribution: "Licencia médica" },
  { week: "Sem 2 - Feb", revenue: 30800, revenueDelta: 600, margin: 7700, marginDelta: 300, attribution: "Reincorporación" },
  { week: "Sem 3 - Feb", revenue: 31200, revenueDelta: 400, margin: 7900, marginDelta: 200, attribution: "Normal" },
  { week: "Sem 4 - Feb", revenue: 29400, revenueDelta: -1800, margin: 7400, marginDelta: -500, attribution: "Horas no reconocidas" },
];

export const coeOptions = ["Todos", "Tecnología", "Data", "PMO", "Diseño", "Calidad", "Infraestructura"];
export const roleOptions = ["Todos", "Desarrollador Senior", "Desarrollador Frontend", "Desarrollador Backend", "Analista de Datos", "Gerente de Proyecto", "Diseñador UX", "QA Engineer", "DevOps Engineer"];
export const seniorityOptions = ["Todos", "Junior", "Mid", "Senior"];
export const statusOptions = ["Todos", "Operando", "Proyectado"];
