import type { SyncOperation } from "@repo/types";
import type { SyncService } from "./service.ts";

export interface HttpResponse {
  status: number;
  body: { success: boolean; data?: unknown; message: string };
}

const VALID_ENTITIES = new Set(["goal", "project", "task", "taskSession", "plannerEntry", "scheduleSettings"]);

/** Controller layer — validates request boundaries and shapes standardized responses. */
export class SyncController {
  private readonly service: SyncService;

  constructor(service: SyncService) {
    this.service = service;
  }

  handleHealth(): HttpResponse {
    return { status: 200, body: { success: true, data: { status: "ok" }, message: "Sync server healthy." } };
  }

  handlePush(body: unknown): HttpResponse {
    if (!body || typeof body !== "object") {
      return { status: 400, body: { success: false, message: "Request body must be JSON." } };
    }
    const { userId, deviceId, operations } = body as {
      userId?: unknown;
      deviceId?: unknown;
      operations?: unknown;
    };
    if (typeof userId !== "string" || !userId.trim()) {
      return { status: 400, body: { success: false, message: "userId is required." } };
    }
    if (typeof deviceId !== "string" || !deviceId.trim()) {
      return { status: 400, body: { success: false, message: "deviceId is required." } };
    }
    if (!Array.isArray(operations)) {
      return { status: 400, body: { success: false, message: "operations must be an array." } };
    }
    for (const op of operations) {
      if (!op || typeof op !== "object" || !VALID_ENTITIES.has(String((op as SyncOperation).entity))) {
        return { status: 400, body: { success: false, message: "Invalid sync operation entity." } };
      }
      if (typeof (op as SyncOperation).operationId !== "string" || typeof (op as SyncOperation).entityId !== "string") {
        return { status: 400, body: { success: false, message: "operationId and entityId are required." } };
      }
    }

    const result = this.service.pushOperations(userId.trim(), deviceId.trim(), operations as SyncOperation[]);
    return { status: 200, body: { success: true, data: result, message: "Push processed." } };
  }

  handlePull(url: URL): HttpResponse {
    const userId = url.searchParams.get("userId")?.trim() ?? "";
    if (!userId) {
      return { status: 400, body: { success: false, message: "userId query parameter is required." } };
    }
    const cursor = url.searchParams.get("cursor");
    const limitParam = url.searchParams.get("limit");
    const limit = limitParam ? Number.parseInt(limitParam, 10) || 200 : 200;
    const result = this.service.pullChanges(userId, cursor, limit);
    return { status: 200, body: { success: true, data: result, message: "Changes fetched." } };
  }
}
