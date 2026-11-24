/**
 * Fictional demonstration scenario used by the seed script, the
 * "Reset demo data" feature and the test-suite.
 *
 * Registration order is intentionally different from urgency order
 * (C-03, A-01, D-04, B-02) so that the two allocation strategies produce
 * visibly different results.
 *
 * The road network contains alternative routes so Dijkstra has real
 * choices to make (all roads are two-way, weights in minutes):
 *
 *   DEPOT – A-01  12        B-02 – C-03   9
 *   DEPOT – B-02   7        C-03 – D-04   6
 *   B-02  – A-01   3        A-01 – D-04  15
 *   DEPOT – C-03  20        DEPOT – D-04 18  (blocked)
 *
 * Expected shortest routes (with DEPOT–D-04 blocked):
 *   B-02: DEPOT → B-02                    =  7 min
 *   A-01: DEPOT → B-02 → A-01             = 10 min  (direct road is 12)
 *   C-03: DEPOT → B-02 → C-03             = 16 min  (direct road is 20)
 *   D-04: DEPOT → B-02 → C-03 → D-04      = 22 min  (via A-01 would be 25)
 */
import type { UrgencyLevel } from "@/types/domain";

export const DEMO_SCENARIO_NAME = "Demo Scenario — Riverside District";
export const DEMO_SCENARIO_DESCRIPTION =
  "Fictional four-shelter scenario with limited water, food and medicine stock, used to compare allocation strategies.";

export const DEMO_DEPOT = {
  name: "Central Supply Depot",
  position: { x: 0, y: 260 },
} as const;

export interface DemoResource {
  code: string;
  name: string;
  unit: string;
  available: number;
  description: string;
}

export const DEMO_RESOURCES: readonly DemoResource[] = [
  {
    code: "WATER",
    name: "Drinking water",
    unit: "cases",
    available: 100,
    description: "Sealed cases of bottled drinking water.",
  },
  {
    code: "FOOD",
    name: "Food",
    unit: "ration packs",
    available: 150,
    description: "Non-perishable daily ration packs.",
  },
  {
    code: "MEDICINE",
    name: "Medicine",
    unit: "kits",
    available: 50,
    description: "General first-aid and medicine kits.",
  },
];

export interface DemoShelter {
  code: string;
  name: string;
  population: number;
  urgency: UrgencyLevel;
  position: { x: number; y: number };
  requests: Record<string, number>;
}

/** Listed in REGISTRATION order. */
export const DEMO_SHELTERS: readonly DemoShelter[] = [
  {
    code: "C-03",
    name: "Hillview Community Hall",
    population: 180,
    urgency: "MEDIUM",
    position: { x: 300, y: 430 },
    requests: { WATER: 50, FOOD: 40, MEDICINE: 15 },
  },
  {
    code: "A-01",
    name: "Riverside School Gym",
    population: 420,
    urgency: "CRITICAL",
    position: { x: 480, y: 20 },
    requests: { WATER: 100, FOOD: 50, MEDICINE: 20 },
  },
  {
    code: "D-04",
    name: "Eastside Library",
    population: 90,
    urgency: "LOW",
    position: { x: 680, y: 270 },
    requests: { WATER: 30, FOOD: 20, MEDICINE: 10 },
  },
  {
    code: "B-02",
    name: "Northgate Sports Centre",
    population: 260,
    urgency: "HIGH",
    position: { x: 260, y: 110 },
    requests: { WATER: 70, FOOD: 80, MEDICINE: 10 },
  },
];

export const DEPOT_KEY = "DEPOT";

export interface DemoRoad {
  /** DEPOT_KEY or a shelter code. */
  from: string;
  to: string;
  travelTime: number;
  blocked: boolean;
}

export const DEMO_ROADS: readonly DemoRoad[] = [
  { from: DEPOT_KEY, to: "A-01", travelTime: 12, blocked: false },
  { from: DEPOT_KEY, to: "B-02", travelTime: 7, blocked: false },
  { from: "B-02", to: "A-01", travelTime: 3, blocked: false },
  { from: DEPOT_KEY, to: "C-03", travelTime: 20, blocked: false },
  { from: "B-02", to: "C-03", travelTime: 9, blocked: false },
  { from: "C-03", to: "D-04", travelTime: 6, blocked: false },
  { from: "A-01", to: "D-04", travelTime: 15, blocked: false },
  { from: DEPOT_KEY, to: "D-04", travelTime: 18, blocked: true },
];
