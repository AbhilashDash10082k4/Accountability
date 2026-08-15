import {
  CreateFocusSessionInput,
  FocusSessionRepository,
} from "../repositories/focus-session.repository.js";
import {
  CreateFocusSessionDTO,
  createFocusSessionSchema,
} from "../validation/focus-session.validator.js";

export class CreateFocusSessionService {
  private repository = new FocusSessionRepository();

  async execute(dto: CreateFocusSessionDTO) {
    // Validate input
    const validatedData = createFocusSessionSchema.parse(dto);

    // Map to DB input
    const input: CreateFocusSessionInput = {
      userId: validatedData.userId,
      title: validatedData.title,
      status: validatedData.status,
      blockedApps: validatedData.blockedApps,
      startTime: new Date(validatedData.startTime),
    };

    return this.repository.createFocusSession(input);
  }
}

export class GetActiveFocusSessionService {
  private repository = new FocusSessionRepository();

  async execute(userId: string) {
    return this.repository.getActiveSession(userId);
  }
}
