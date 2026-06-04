import { Router } from "express";
import { PrismaClient } from "@prisma/client";
import { taskBodySchema } from "../validation.js";
import { runTask, toTaskConfig, PLATFORM } from "../../core/task-runner.js";
import { reloadScheduler } from "../../scheduler/index.js";
import { getAdapter } from "../../platforms/adapter.js";

const prisma = new PrismaClient();
export const tasksRouter = Router();

function taskDataFromBody(body: ReturnType<typeof taskBodySchema.parse>) {
  return {
    platform: PLATFORM,
    taskName: body.taskName,
    enabled: body.enabled,
    sourceCollection: body.sourceCollection,
    targetCollection: body.targetCollection,
    topN: body.topN,
    metafieldNamespace: body.metafieldNamespace,
    metafieldKey: body.metafieldKey,
    metafieldValue: body.metafieldValue,
    cron: body.cron,
    apiConfig: JSON.stringify(body.apiConfig),
  };
}

tasksRouter.get("/", async (_req, res) => {
  const tasks = await prisma.task.findMany({
    orderBy: { updatedAt: "desc" },
  });
  res.json(tasks);
});

tasksRouter.get("/:id", async (req, res) => {
  const task = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json(task);
});

tasksRouter.post("/", async (req, res) => {
  const parsed = taskBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const task = await prisma.task.create({
    data: taskDataFromBody(parsed.data),
  });

  await reloadScheduler();
  res.status(201).json(task);
});

tasksRouter.put("/:id", async (req, res) => {
  const parsed = taskBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: taskDataFromBody(parsed.data),
    });
    await reloadScheduler();
    res.json(task);
  } catch {
    res.status(404).json({ error: "Task not found" });
  }
});

tasksRouter.delete("/:id", async (req, res) => {
  try {
    await prisma.task.delete({ where: { id: req.params.id } });
    await reloadScheduler();
    res.status(204).send();
  } catch {
    res.status(404).json({ error: "Task not found" });
  }
});

tasksRouter.post("/:id/run", async (req, res) => {
  try {
    const stats = await runTask(req.params.id);
    res.json(stats);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

tasksRouter.post("/:id/collections", async (req, res) => {
  const task = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  try {
    const config = toTaskConfig(task);
    const collections = await getAdapter().listCollections(config);
    res.json(collections);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});
