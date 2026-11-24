import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/layout/page-header";
import { DepotForm, ScenarioForm } from "@/components/settings/scenario-form";
import { ResetDemoCard } from "@/components/settings/reset-demo-card";
import { ThemeSettings } from "@/components/settings/theme-settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveScenario, getDepot } from "@/services/scenario.service";
import { countRuns } from "@/services/simulation.service";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await connection(); // read live data at request time
  const [scenario, depot, runCount] = await Promise.all([
    getActiveScenario(),
    getDepot(),
    countRuns(),
  ]);

  return (
    <>
      <PageHeader title="Settings" description="Scenario details, supply depot, appearance and demonstration data." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Scenario</CardTitle>
            <CardDescription>The name is recorded with every simulation run.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScenarioForm scenario={scenario} />
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Supply depot</CardTitle>
              <CardDescription>
                The single source node for routing. {depot ? "" : "No depot exists yet; create one to enable routing."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DepotForm depot={depot} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Choose light, dark or follow your system setting.</CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeSettings />
            </CardContent>
          </Card>
        </div>
      </div>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Demonstration data</CardTitle>
          <CardDescription>Restore the reproducible demo scenario used for presentations.</CardDescription>
        </CardHeader>
        <CardContent>
          <ResetDemoCard runCount={runCount} />
        </CardContent>
      </Card>
    </>
  );
}
