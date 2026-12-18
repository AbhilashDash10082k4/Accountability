import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { getSyncDatabase } from "./db.ts";
import { SyncRepository } from "./repository.ts";
import { SyncService } from "./service.ts";
import { SyncController, type HttpResponse } from "./controller.ts";

const PORT = Number(process.env.SYNC_PORT || 4040);
const HOST = process.env.SYNC_HOST || "0.0.0.0";
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 300;

const buckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(clientKey);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) return false;
  bucket.count += 1;
  return true;
}

function writeJson(res: ServerResponse, response: HttpResponse): void {
  res.writeHead(response.status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(JSON.stringify(response.body));
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

const db = getSyncDatabase();
const controller = new SyncController(new SyncService(new SyncRepository(db)));

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    writeJson(res, { status: 204, body: { success: true, message: "" } });
    return;
  }

  const clientIp = req.socket.remoteAddress ?? "unknown";
  if (!checkRateLimit(clientIp)) {
    writeJson(res, { status: 429, body: { success: false, message: "Too many sync requests. Retry shortly." } });
    return;
  }

  const url = new URL(req.url ?? "/", `http://${req.headers.host || "localhost"}`);
  try {
    if (req.method === "GET" && url.pathname === "/health") {
      writeJson(res, controller.handleHealth());
      return;
    }
    if (req.method === "POST" && url.pathname === "/sync/push") {
      const body = await readJsonBody(req);
      writeJson(res, controller.handlePush(body));
      return;
    }
    if (req.method === "GET" && url.pathname === "/sync/pull") {
      writeJson(res, controller.handlePull(url));
      return;
    }
    writeJson(res, { status: 404, body: { success: false, message: "Route not found." } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync request failed.";
    writeJson(res, { status: 400, body: { success: false, message } });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`FocusOS sync server listening on http://${HOST}:${PORT}`);
});
