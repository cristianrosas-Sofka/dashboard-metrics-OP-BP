import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Menu } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1 overflow-auto">
          <div className="sticky top-0 z-30 flex items-center h-12 border-b bg-background/95 backdrop-blur px-4">
            <SidebarTrigger>
              <Menu className="h-5 w-5 text-muted-foreground" />
            </SidebarTrigger>
            <span className="ml-3 text-sm font-semibold text-muted-foreground tracking-wide uppercase">
              Dashboard
            </span>
          </div>
          <div>{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}
