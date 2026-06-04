import cron from "node-cron";
import { PrismaClient } from "@prisma/client";
import { runTask } from "../core/task-runner.js";

const prisma = new PrismaClient();
const scheduledJobs = new Map<string, cron.ScheduledTask>();

export async function reloadScheduler(): Promise<void> {
  for (const job of scheduledJobs.values()) {
    job.stop();
  }
  scheduledJobs.clear();

  const tasks = await prisma.task.findMany({ where: { enabled: true } });

  for (const task of tasks) {
    if (!cron.validate(task.cron)) {
      console.warn(`Invalid cron for task ${task.id}: ${task.cron}`);
      continue;
    }

    const job = cron.schedule(task.cron, async () => {
      console.log(`[scheduler] Running task ${task.taskName} (${task.id})`);
      try {
        await runTask(task.id);
      } catch (err) {
        console.error(`[scheduler] Task ${task.id} failed:`, err);
      }
    });

    scheduledJobs.set(task.id, job);
  }

  console.log(`[scheduler] Loaded ${scheduledJobs.size} task(s)`);
}

export function stopScheduler(): void {
  for (const job of scheduledJobs.values()) {
    job.stop();
  }
  scheduledJobs.clear();
}
