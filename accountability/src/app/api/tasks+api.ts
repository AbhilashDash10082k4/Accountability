import { GetTasksService } from "@/backend";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const userId = url.searchParams.get("userId");

    if (!userId) {
      return Response.json({ msg: "Missing userId" }, { status: 400 });
    }

    const taskService = new GetTasksService();
    const tasks = await taskService.execute(userId);

    return Response.json({ msg: "success", data: tasks }, { status: 200 });
  } catch (error: any) {
    console.error("Error in GET /api/tasks:", error);
    return Response.json(
      { msg: "Failed", error: error?.message || String(error) },
      { status: 500 },
    );
  }
}

