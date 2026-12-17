import { z } from "zod";

const nullableText = z.string().trim().max(10000).nullable().optional();
const isoDate = z.iso.date().nullable().optional();
const isoDateTime = z.iso.datetime({ offset: true }).nullable().optional();

export const focusGoalSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: nullableText,
  category: z.string().trim().min(1).max(80),
  status: z.enum(["active", "paused", "completed", "archived"]),
  targetDate: isoDate,
  progressMode: z.enum(["manual", "tasks"]),
  progressPercent: z.number().int().min(0).max(100),
});

export const focusProjectSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  goalId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(200),
  description: nullableText,
  status: z.enum(["active", "paused", "completed", "archived"]),
  targetDate: isoDate,
});

export const focusTaskSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  projectId: z.string().uuid().nullable().optional(),
  goalId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  description: nullableText,
  category: z.string().trim().max(80).default("General"),
  priority: z.enum(["P0", "P1", "P2", "P3"]).default("P2"),
  estimatedMinutes: z.number().int().min(1).max(10080),
  plannedMinutes: z.number().int().min(0).max(10080).default(0),
  dueDate: isoDate,
  completionCriteria: nullableText,
  status: z.enum(["todo", "in_progress", "blocked", "completed"]).default("todo"),
  scheduledDate: isoDate,
  scheduledStart: isoDateTime,
  scheduledEnd: isoDateTime,
  isLocked: z.boolean().default(false),
}).superRefine((task, ctx) => {
  if (task.scheduledStart && task.scheduledEnd &&
      Date.parse(task.scheduledEnd) <= Date.parse(task.scheduledStart)) {
    ctx.addIssue({
      code: "custom",
      path: ["scheduledEnd"],
      message: "Scheduled end must be after scheduled start",
    });
  }
});

export const focusTaskSessionSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  taskId: z.string().uuid(),
  startedAt: z.iso.datetime({ offset: true }),
  endedAt: isoDateTime,
  status: z.enum(["active", "paused", "completed", "cancelled"]),
  elapsedSeconds: z.number().int().min(0),
  focusSeconds: z.number().int().min(0),
  lastResumedAt: isoDateTime,
});

export const dailyScheduleSettingsSchema = z.object({
  mode: z.enum(["manual", "automatic"]),
  dayStart: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  dayEnd: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  dailyTargetMinutes: z.number().int().positive().max(1440),
  breakMinutes: z.number().int().min(0).max(180),
}).refine((settings) => settings.dayEnd > settings.dayStart, {
  path: ["dayEnd"],
  message: "Day end must be later than day start",
});

export type FocusGoalInput = z.input<typeof focusGoalSchema>;
export type FocusProjectInput = z.input<typeof focusProjectSchema>;
export type FocusTaskInput = z.input<typeof focusTaskSchema>;
export type FocusTaskSessionInput = z.input<typeof focusTaskSessionSchema>;
export type DailyScheduleSettingsInput = z.input<typeof dailyScheduleSettingsSchema>;
