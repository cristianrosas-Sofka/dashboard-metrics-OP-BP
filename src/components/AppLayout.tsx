import { useLocation, useNavigate } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import { BarChart3, DollarSign } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isFinanciera = location.pathname === "/financiera";

  const handleToggle = (checked: boolean) => {
    navigate(checked ? "/financiera" : "/");
  };

  return (
    <div className="min-h-screen flex flex-col w-full">
      <header className="sticky top-0 z-30 flex items-center h-12 border-b bg-background/95 backdrop-blur px-4 gap-4">
        <div className="flex items-center gap-2">
          <BarChart3 className={`h-4 w-4 transition-colors ${!isFinanciera ? "text-primary" : "text-muted-foreground"}`} />
          <span className={`text-xs font-semibold uppercase tracking-wide transition-colors ${!isFinanciera ? "text-foreground" : "text-muted-foreground"}`}>
            Gestión Operación
          </span>
        </div>
        <Switch checked={isFinanciera} onCheckedChange={handleToggle} />
        <div className="flex items-center gap-2">
          <DollarSign className={`h-4 w-4 transition-colors ${isFinanciera ? "text-primary" : "text-muted-foreground"}`} />
          <span className={`text-xs font-semibold uppercase tracking-wide transition-colors ${isFinanciera ? "text-foreground" : "text-muted-foreground"}`}>
            Financiera
          </span>
        </div>
      </header>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
