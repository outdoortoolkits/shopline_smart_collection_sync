import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type ExecutionLog, type Task } from "../api/client";
import { useI18n } from "../i18n/context";
import type { TranslationKey } from "../i18n/translations";

function statusBadge(status: string, t: (k: TranslationKey) => string) {
  const cls =
    status === "success"
      ? "badge-success"
      : status === "failed"
        ? "badge-failed"
        : "badge-partial";
  const labelKey = `status${status.charAt(0).toUpperCase()}${status.slice(1)}` as TranslationKey;
  const label = ["statusSuccess", "statusFailed", "statusPartial", "statusRunning"].includes(labelKey)
    ? t(labelKey)
    : status;
  return <span className={`badge ${cls}`}>{label}</span>;
}

export default function Logs() {
  const { t, locale } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const taskIdFilter = searchParams.get("taskId") ?? "";

  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dateLocale = locale === "zh" ? "zh-CN" : "en-US";

  useEffect(() => {
    api.listTasks().then(setTasks).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .listLogs(taskIdFilter || undefined)
      .then(setLogs)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [taskIdFilter]);

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="form-row" style={{ maxWidth: 320 }}>
          <label>{t("filterByTask")}</label>
          <select
            value={taskIdFilter}
            onChange={(e) => {
              const v = e.target.value;
              if (v) setSearchParams({ taskId: v });
              else setSearchParams({});
            }}
          >
            <option value="">{t("allTasks")}</option>
            {tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.taskName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="empty">{t("loading")}</p>
        ) : logs.length === 0 ? (
          <p className="empty">{t("noLogs")}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t("colTaskName")}</th>
                <th>{t("colStart")}</th>
                <th>{t("colEnd")}</th>
                <th>{t("colSet")}</th>
                <th>{t("colClear")}</th>
                <th>{t("colStatus")}</th>
                <th>{t("colMessage")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{log.task?.taskName ?? log.taskId.slice(0, 8)}</td>
                  <td>{new Date(log.startTime).toLocaleString(dateLocale)}</td>
                  <td>
                    {log.endTime
                      ? new Date(log.endTime).toLocaleString(dateLocale)
                      : "—"}
                  </td>
                  <td>{log.setCount}</td>
                  <td>{log.clearCount}</td>
                  <td>{statusBadge(log.status, t)}</td>
                  <td>
                    <pre
                      style={{
                        margin: 0,
                        fontSize: "0.75rem",
                        whiteSpace: "pre-wrap",
                        maxWidth: 360,
                        color: "var(--muted)",
                      }}
                    >
                      {log.message ?? "—"}
                    </pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
