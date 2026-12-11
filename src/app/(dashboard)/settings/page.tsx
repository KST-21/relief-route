import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/layout/page-header";
import { DepotForm } from "@/components/settings/depot-form";
import { ResetDemoCard } from "@/components/settings/reset-demo-card";
import { ThemeSettings } from "@/components/settings/theme-settings";
import { TimeZoneSettings } from "@/components/settings/time-zone-settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDepot } from "@/services/scenario.service";
import { countRuns } from "@/services/simulation.service";
import { requirePageDepot, requirePageUser } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Settings" };

const SettingsPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsPageContent />
    </Suspense>
  );
};

export default SettingsPage;

const SettingsPageContent = async () => {
  await connection(); // read live data at request time
  const user = await requirePageUser();
  const appearance = (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <ThemeSettings />
        <TimeZoneSettings />
      </CardContent>
    </Card>
  );
  // Depot and demo data belong to the depot officer.
  if (user.role !== "DEPOT_OFFICER") {
    return (
      <>
        <PageHeader title="Settings" description="Appearance and time zone." />
        <div className="grid gap-4 lg:grid-cols-2">{appearance}</div>
      </>
    );
  }

  const { depot: current } = await requirePageDepot({ officerOnly: true });
  const [depot, runCount] = await Promise.all([
    getDepot(current.id),
    countRuns(current.id),
  ]);

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Supply depot</CardTitle>
          </CardHeader>
          <CardContent>
            <DepotForm depot={depot} />
          </CardContent>
        </Card>
        {appearance}
      </div>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Demonstration data</CardTitle>
        </CardHeader>
        <CardContent>
          <ResetDemoCard runCount={runCount} />
        </CardContent>
      </Card>
    </>
  );
};
