import Project from "../models/projectModel.js";
import TimeLog from "../models/timeLog.js";
import { daysBetween, toDayString } from "../utils/payment.js";

export interface Insight {
  id: string;
  type: "success" | "warning" | "info";
  message: string;
  action: string | null;
}

export interface InsightProject {
  id: string;
  name: string;
  status: "active" | "completed";
  estimatedHours: number;
  agreedPrice: number;
  paymentStatus?: "paid" | "unpaid" | undefined;
  paymentDueDate?: Date | null | undefined;
  updatedAt?: Date | null | undefined;
}

export interface InsightLog {
  projectId: string;
  hoursWorked: number;
  date: Date;
}

const money = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;
const hours = (value: number) => `${Math.round(value * 10) / 10}`;

// Pure function: turns plain data into tips, so it can be tested without a database.
export const buildInsights = (input: {
  projects: InsightProject[];
  logs: InsightLog[];
  today: string; // YYYY-MM-DD
}): Insight[] => {
  const { projects, logs, today } = input;
  const insights: Insight[] = [];

  const loggedByProject = new Map<string, number>();
  for (const log of logs) {
    loggedByProject.set(log.projectId, (loggedByProject.get(log.projectId) ?? 0) + log.hoursWorked);
  }

  // 1. Scope creep: more hours logged than estimated
  for (const project of projects) {
    const logged = loggedByProject.get(project.id) ?? 0;
    if (project.estimatedHours > 0 && logged > project.estimatedHours) {
      const over = Math.round(((logged - project.estimatedHours) / project.estimatedHours) * 100);
      insights.push({
        id: `scope-creep-${project.id}`,
        type: "warning",
        message: `"${project.name}" is ${over}% over its estimate (${hours(logged)} hrs logged vs ${hours(project.estimatedHours)} estimated). Consider talking to the client about scope.`,
        action: "/projects",
      });
    }
  }

  // 2. Effective hourly rate, compared with your own average
  const rated = projects
    .map((project) => ({ project, logged: loggedByProject.get(project.id) ?? 0 }))
    .filter((item) => item.logged > 0 && item.project.agreedPrice > 0);
  const totalPrice = rated.reduce((sum, item) => sum + item.project.agreedPrice, 0);
  const totalHours = rated.reduce((sum, item) => sum + item.logged, 0);
  if (totalHours > 0) {
    const average = totalPrice / totalHours;
    insights.push({
      id: "average-rate",
      type: "info",
      message: `Your average effective rate is ${money(average)}/hour across ${rated.length} project${rated.length === 1 ? "" : "s"} with logged time.`,
      action: null,
    });
    if (rated.length > 1) {
      for (const { project, logged } of rated) {
        const rate = project.agreedPrice / logged;
        if (logged >= 5 && rate < average * 0.7) {
          insights.push({
            id: `low-rate-${project.id}`,
            type: "warning",
            message: `"${project.name}" pays only ${money(rate)}/hour, well below your ${money(average)}/hour average. Price similar work higher next time.`,
            action: "/projects",
          });
        }
      }
    }
  }

  // 3. Overdue payments
  for (const project of projects) {
    if (project.paymentStatus === "paid" || !project.paymentDueDate || project.agreedPrice <= 0) continue;
    const late = daysBetween(toDayString(project.paymentDueDate), today);
    if (late > 0) {
      insights.push({
        id: `payment-overdue-${project.id}`,
        type: "warning",
        message: `Payment for "${project.name}" (${money(project.agreedPrice)}) is ${late} day${late === 1 ? "" : "s"} overdue. Send a reminder.`,
        action: "/projects",
      });
    }
  }

  // 4. Active projects nobody has touched for 30+ days
  const stale = projects.filter(
    (project) =>
      project.status === "active" &&
      project.updatedAt &&
      daysBetween(toDayString(project.updatedAt), today) > 30
  );
  if (stale.length > 0) {
    insights.push({
      id: "stale-projects",
      type: "warning",
      message: `${stale.length} active project${stale.length === 1 ? " hasn't" : "s haven't"} been updated in over 30 days. Time to review.`,
      action: "/projects",
    });
  }

  // 5. Hours logged in the last 7 days
  const weekHours = logs
    .filter((log) => {
      const age = daysBetween(toDayString(log.date), today);
      return age >= 0 && age < 7;
    })
    .reduce((sum, log) => sum + log.hoursWorked, 0);
  if (weekHours > 0) {
    insights.push({
      id: "hours-week",
      type: "success",
      message: `You logged ${hours(weekHours)} hours in the last 7 days.`,
      action: "/projects",
    });
  }

  // Warnings first, then info, then good news; at most 8
  const order = { warning: 0, info: 1, success: 2 } as const;
  return insights.sort((a, b) => order[a.type] - order[b.type]).slice(0, 8);
};

export const GenerateInsights = async (userId: string, today: string) => {
  const [projectDocs, logDocs] = await Promise.all([
    Project.find({ userId }),
    TimeLog.find({ userId }),
  ]);
  return buildInsights({
    today,
    projects: projectDocs.map((project) => ({
      id: String(project._id),
      name: project.name,
      status: project.status,
      estimatedHours: project.estimatedHours,
      agreedPrice: project.agreedPrice,
      paymentStatus: project.paymentStatus,
      paymentDueDate: project.paymentDueDate,
      updatedAt: project.updatedAt,
    })),
    logs: logDocs.map((log) => ({
      projectId: String(log.projectId),
      hoursWorked: log.hoursWorked,
      date: log.date,
    })),
  });
};
