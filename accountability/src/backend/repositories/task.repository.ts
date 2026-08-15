import { CreateTaskInput, prisma, TaskStatus } from "..";

export class TaskRepository {
  async createTask(data: CreateTaskInput) {
    // Ensure User record exists before task creation
    await prisma.user.upsert({
      where: { id: data.userId },
      update: {},
      create: { id: data.userId, name: "User" },
    });

    const dataCreated = await prisma.task.create({
      data: {
        ...data,
        status: TaskStatus.PENDING,
        activityLogs: {
          create: {
            action: "TASK_CREATED",
            metadata: {
              title: data.title,
              startTime: data.startTime,
              endTime: data.endTime,
            },
          },
        },
      },
    });
    return dataCreated;
  }

  async getTasksByUserId(userId: string) {
    return prisma.task.findMany({
      where: { userId },
      orderBy: { created_at: "desc" },
    });
  }
}
