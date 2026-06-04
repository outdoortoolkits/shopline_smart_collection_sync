import express from "express";
import cors from "cors";
import { tasksRouter } from "./api/routes/tasks.js";
import { logsRouter } from "./api/routes/logs.js";
import { reloadScheduler, stopScheduler } from "./scheduler/index.js";

const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/tasks", tasksRouter);
app.use("/api/logs", logsRouter);

async function main() {
  await reloadScheduler();
  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

process.on("SIGTERM", () => {
  stopScheduler();
  process.exit(0);
});
