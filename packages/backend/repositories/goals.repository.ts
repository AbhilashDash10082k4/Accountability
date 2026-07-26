import { UpsertGoalInput } from "@repo/types";
import { prisma } from "@repo/db";
export class GoalsRepository {
  async getGoalByUserId(userId: string) {
    return prisma.userGoal.findUnique({
      where: { userId },
    });
  }

  async upsertGoal(data: UpsertGoalInput) {
    return prisma.userGoal.upsert({
      where: { userId: data.userId },
      update: {
        fiveYearGoal: data.fiveYearGoal,
        oneYearGoal: data.oneYearGoal,
        monthlyGoal: data.monthlyGoal,
        pathCommitment: data.pathCommitment,
      },
      create: {
        userId: data.userId,
        fiveYearGoal: data.fiveYearGoal,
        oneYearGoal: data.oneYearGoal,
        monthlyGoal: data.monthlyGoal,
        pathCommitment: data.pathCommitment,
      },
    });
  }
}
