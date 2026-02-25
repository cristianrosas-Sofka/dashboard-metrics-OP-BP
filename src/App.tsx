import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import Index from "./pages/Index";
import Financiera from "./pages/Financiera";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Render both pages always, hide inactive one with CSS to preserve state
function PersistentPages() {
  const location = useLocation();
  return (
    <>
      <div style={{ display: location.pathname === "/" ? "block" : "none" }}>
        <Index />
      </div>
      <div style={{ display: location.pathname === "/financiera" ? "block" : "none" }}>
        <Financiera />
      </div>
      {location.pathname !== "/" && location.pathname !== "/financiera" && <NotFound />}
    </>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppLayout>
          <PersistentPages />
        </AppLayout>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
