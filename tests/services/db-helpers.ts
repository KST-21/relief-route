import { describe } from "vitest";

/** `describe` that is skipped (with a reason) when no test database is configured. */
export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);

export const describeWithDb: typeof describe = hasTestDatabase
  ? describe
  : (describe.skip as typeof describe);

if (!hasTestDatabase) {
  console.warn("[tests] TEST_DATABASE_URL is not set — database service tests are skipped.");
}

export const resetToDemo = async (): Promise<void> => {
  const { resetDemoData } = await import("@/services/scenario.service");
  await resetDemoData({ clearHistory: true });
};
