import { CreateTaskService, createTaskValidator } from "@/backend";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedTask = createTaskValidator.parse(body);
    const newTask = new CreateTaskService();
    const start = new Date(validatedTask.startTime);
    const end = new Date(validatedTask.endTime);
    const durationMins = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 60)),
    );

    const task = await newTask.execute({
      title: validatedTask.title,
      description: validatedTask.description || "",
      startTime: start,
      endTime: end,
      userId: validatedTask.userId,
      aimId: validatedTask.aimId,
      durationMins,
    });

    return Response.json({ msg: "success", data: task }, { status: 201 });
  } catch (error: any) {
    console.error("Error in POST /api/createTask:", error);
    return Response.json(
      { msg: "Failed", error: error?.message || String(error) },
      { status: 400 },
    );
  }
}
