import type { ReactNode } from "react";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { ControlPanel } from "@/components/demo/ControlPanel";
import { DemoTour } from "@/components/demo/DemoTour";
import { ToastProvider } from "@/components/ui/Toast";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <div className="grid grid-cols-[56px_1fr] lg:grid-cols-[248px_1fr] h-screen overflow-hidden">
        <Sidebar />
        <div className="flex flex-col min-w-0 min-h-0">
          <Topbar />
          <main className="flex-1 overflow-y-auto min-w-0 px-4 sm:px-6 py-6">{children}</main>
        </div>
        {/* Presenter-only "director's booth" — hidden until Ctrl+Shift+. or a
            triple-click on the sidebar logo. Absent in live mode. */}
        <ControlPanel />
        {/* Guided walkthrough — launched from the booth or `lotmark:start-tour`. */}
        <DemoTour />
        {/* ⌘K command palette — jump to any screen or fire a demo beat. */}
        <CommandPalette />
      </div>
    </ToastProvider>
  );
}
