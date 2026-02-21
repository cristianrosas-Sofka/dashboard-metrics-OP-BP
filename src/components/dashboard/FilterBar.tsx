import { FilterState } from "@/types/dashboard";
import { coeOptions, roleOptions, seniorityOptions, statusOptions } from "@/data/mockData";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Filter } from "lucide-react";

interface FilterBarProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
}

export function FilterBar({ filters, onChange }: FilterBarProps) {
  const update = (key: keyof FilterState, value: string) =>
    onChange({ ...filters, [key]: value });

  return (
    <div className="dashboard-section">
      <div className="mb-3 flex items-center gap-2">
        <Filter className="h-4 w-4 text-accent" />
        <span className="text-sm font-semibold text-foreground">Filtros</span>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <Select value={filters.coe} onValueChange={(v) => update("coe", v)}>
          <SelectTrigger><SelectValue placeholder="COE" /></SelectTrigger>
          <SelectContent>
            {coeOptions.map((o) => (
              <SelectItem key={o} value={o}>{o}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.role} onValueChange={(v) => update("role", v)}>
          <SelectTrigger><SelectValue placeholder="Rol" /></SelectTrigger>
          <SelectContent>
            {roleOptions.map((o) => (
              <SelectItem key={o} value={o}>{o}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.seniority} onValueChange={(v) => update("seniority", v)}>
          <SelectTrigger><SelectValue placeholder="Seniority" /></SelectTrigger>
          <SelectContent>
            {seniorityOptions.map((o) => (
              <SelectItem key={o} value={o}>{o}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.status} onValueChange={(v) => update("status", v)}>
          <SelectTrigger><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            {statusOptions.map((o) => (
              <SelectItem key={o} value={o}>{o}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          placeholder="Buscar persona..."
          value={filters.personName}
          onChange={(e) => update("personName", e.target.value)}
          className="col-span-2"
        />
      </div>
    </div>
  );
}
