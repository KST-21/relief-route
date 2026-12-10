import { Suspense } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SiteHeader } from "@/components/layout/site-header";
import { ViewerSidebar } from "@/components/layout/viewer-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

// Cache Components is enabled: pages read the database at request time and
// stream inside the Suspense boundary provided by ./loading.tsx. The sidebar
// reads the session, so it streams in behind its own boundary. Each page
// checks the user's role itself; the sidebar only hides links.

const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <SidebarProvider>
      <Suspense fallback={<AppSidebar viewer={null} />}>
        <ViewerSidebar />
      </Suspense>
      <SidebarInset>
        <SiteHeader />
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default DashboardLayout;
