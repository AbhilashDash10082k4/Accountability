import type {
  DailyScheduleSettings, FocusGoal, FocusProject, FocusTask, FocusTaskSession, PlannerEntry,
} from "@repo/types";

export interface EntityRepository<T, TCreate = T, TUpdate = Partial<T>> {
  getById(id: string): Promise<T | null>;
  getAll(): Promise<T[]>;
  create(input: TCreate): Promise<T>;
  update(id: string, changes: TUpdate): Promise<T>;
  delete(id: string): Promise<void>;
}

export type GoalRepository = EntityRepository<FocusGoal, Omit<FocusGoal, "createdAt" | "updatedAt" | "sync">>;
export type ProjectRepository = EntityRepository<FocusProject, Omit<FocusProject, "createdAt" | "updatedAt" | "sync">>;
export type TaskRepository = EntityRepository<FocusTask, Omit<FocusTask, "createdAt" | "updatedAt" | "sync">>;

export interface TaskSessionRepository {
  getById(id: string): Promise<FocusTaskSession | null>;
  getForTask(taskId: string): Promise<FocusTaskSession[]>;
  getActive(): Promise<FocusTaskSession | null>;
  append(session: FocusTaskSession): Promise<void>;
  update(session: FocusTaskSession): Promise<void>;
}

export interface PlannerRepository {
  getForPeriod(horizon: PlannerEntry["horizon"], periodStart: string): Promise<PlannerEntry[]>;
  upsert(entry: PlannerEntry): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface ScheduleSettingsRepository {
  get(): Promise<DailyScheduleSettings>;
  save(settings: DailyScheduleSettings): Promise<void>;
}

export interface ProductivityRepositories {
  goals: GoalRepository;
  projects: ProjectRepository;
  tasks: TaskRepository;
  sessions: TaskSessionRepository;
  planner: PlannerRepository;
  scheduleSettings: ScheduleSettingsRepository;
}
