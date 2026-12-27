import test from "node:test";
import assert from "node:assert/strict";
import { buildInsights, type InsightLog, type InsightProject } from "../services/insightService.js";

const project = (over: Partial<InsightProject> & { id: string }): InsightProject => ({
  name: `Project ${over.id}`,
  status: "active",
  estimatedHours: 10,
  agreedPrice: 1000,
  paymentStatus: "unpaid",
  paymentDueDate: null,
  updatedAt: new Date("2026-12-20T00:00:00Z"),
  ...over,
});
const log = (projectId: string, hoursWorked: number, date = "2026-12-26"): InsightLog => ({
  projectId,
  hoursWorked,
  date: new Date(`${date}T00:00:00Z`),
});
const TODAY = "2026-12-27";

test("no data gives no tips and no crash", () => {
  assert.deepEqual(buildInsights({ projects: [], logs: [], today: TODAY }), []);
});

test("flags a project that went over its estimate", () => {
  const tips = buildInsights({ projects: [project({ id: "a", estimatedHours: 10 })], logs: [log("a", 15)], today: TODAY });
  const scope = tips.find((t) => t.id === "scope-creep-a");
  assert.ok(scope);
  assert.match(scope.message, /50% over/);
  assert.equal(scope.type, "warning");
});

test("does not flag scope creep when there is no estimate or hours are within it", () => {
  const tips = buildInsights({
    projects: [project({ id: "a", estimatedHours: 0 }), project({ id: "b", estimatedHours: 10 })],
    logs: [log("a", 50), log("b", 9)],
    today: TODAY,
  });
  assert.equal(tips.some((t) => t.id.startsWith("scope-creep")), false);
});

test("reports the average rate and flags a project far below it", () => {
  const tips = buildInsights({
    projects: [project({ id: "good", agreedPrice: 2000 }), project({ id: "bad", agreedPrice: 200 })],
    logs: [log("good", 10), log("bad", 10)],
    today: TODAY,
  });
  assert.match(tips.find((t) => t.id === "average-rate")!.message, /\$110\/hour/);
  assert.ok(tips.find((t) => t.id === "low-rate-bad"));
  assert.equal(tips.some((t) => t.id === "low-rate-good"), false);
});

test("flags overdue unpaid payments but not paid or future ones", () => {
  const tips = buildInsights({
    projects: [
      project({ id: "late", paymentDueDate: new Date("2026-12-20T00:00:00Z") }),
      project({ id: "paid", paymentStatus: "paid", paymentDueDate: new Date("2026-12-01T00:00:00Z") }),
      project({ id: "future", paymentDueDate: new Date("2026-12-30T00:00:00Z") }),
    ],
    logs: [],
    today: TODAY,
  });
  const ids = tips.map((t) => t.id);
  assert.ok(ids.includes("payment-overdue-late"));
  assert.equal(ids.includes("payment-overdue-paid"), false);
  assert.equal(ids.includes("payment-overdue-future"), false);
  assert.match(tips.find((t) => t.id === "payment-overdue-late")!.message, /7 days overdue/);
});

test("warnings come before good news", () => {
  const tips = buildInsights({ projects: [project({ id: "a", estimatedHours: 5 })], logs: [log("a", 8)], today: TODAY });
  assert.equal(tips[0]!.type, "warning");
  assert.equal(tips[tips.length - 1]!.type, "success");
});
