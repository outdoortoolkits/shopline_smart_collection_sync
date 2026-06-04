import { Router } from "express";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
export const logsRouter = Router();

logsRouter.get("/", async (req, res) => {
  const taskId = req.query.taskId as string | undefined;
  const logs = await prisma.executionLog.findMany({
    where: taskId ? { taskId } : undefined,
    orderBy: { startTime: "desc" },
    take: 100,
    include: {
      task: { select: { taskName: true } },
    },
  });
  res.json(logs);
});

logsRouter.get("/:id", async (req, res) => {
  const log = await prisma.executionLog.findUnique({
    where: { id: req.params.id },
    include: { task: true },
  });
  if (!log) {
    res.status(404).json({ error: "Log not found" });
    return;
  }
  res.json(log);
});
