import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/layout/page-header";
import { DepotForm, ScenarioForm } from "@/components/settings/scenario-form";
import { ResetDemoCard } from "@/components/settings/reset-demo-card";
import { ThemeSettings } from "@/components/settings/theme-settings";
import { TimeZoneSettings } from "@/components/settings/time-zone-settings";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getActiveScenario, getDepot } from "@/services/scenario.service";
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
  // Scenario, depot and demo data belong to the depot officer.
  if (user.role !== "DEPOT_OFFICER") {
    return (
      <>
        <PageHeader title="Settings" description="Appearance and time zone." />
        <div className="grid gap-4 lg:grid-cols-2">{appearance}</div>
      </>
    );
  }

  const { depot: current } = await requirePageDepot({ officerOnly: true });
  const [scenario, depot, runCount] = await Promise.all([
    getActiveScenario(current.id),
    getDepot(current.id),
    countRuns(current.id),
  ]);

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Scenario</CardTitle>
            <CardDescription>
              The name is recorded with every simulation run.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScenarioForm scenario={scenario} />
          </CardContent>
        </Card>
        <div className="space-y-4">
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
