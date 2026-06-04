import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Task } from "../api/client";
import { useI18n } from "../i18n/context";
import type { TranslationKey } from "../i18n/translations";

function statusBadge(status: string | null, t: (k: TranslationKey) => string) {
  if (!status) return <span className="badge">—</span>;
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

export default function TaskList() {
  const { t, locale } = useI18n();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);

  const dateLocale = locale === "zh" ? "zh-CN" : "en-US";

  const load = () => {
    setLoading(true);
    api
      .listTasks()
      .then(setTasks)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleRun = async (id: string) => {
    setRunningId(id);
    setError(null);
    try {
      await api.runTask(id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunningId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(t("deleteConfirm", { name }))) return;
    try {
      await api.deleteTask(id);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  if (loading) return <p className="empty">{t("loading")}</p>;

  return (
    <div>
      {error && <div className="error-banner">{error}</div>}
      <div className="card">
        {tasks.length === 0 ? (
          <p className="empty">
            {t("emptyTasks")}{" "}
            <Link to="/tasks/new">{t("createFirstTask")}</Link>
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t("colTaskName")}</th>
                <th>{t("colEnabled")}</th>
                <th>{t("colCron")}</th>
                <th>{t("colLastRun")}</th>
                <th>{t("colResult")}</th>
                <th>{t("colActions")}</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td>
                    <Link to={`/tasks/${task.id}`}>{task.taskName}</Link>
                    <span className="badge badge-shopline" style={{ marginLeft: 8 }}>
                      {t("badgeShopline")}
                    </span>
                  </td>
                  <td>{task.enabled ? t("enabled") : t("disabled")}</td>
                  <td>
                    <code>{task.cron}</code>
                  </td>
                  <td>
                    {task.lastRunAt
                      ? new Date(task.lastRunAt).toLocaleString(dateLocale)
                      : "—"}
                  </td>
                  <td>{statusBadge(task.lastRunStatus, t)}</td>
                  <td>
                    <div className="actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={runningId === task.id}
                        onClick={() => handleRun(task.id)}
                      >
                        {runningId === task.id ? t("running") : t("runNow")}
                      </button>
                      <Link className="btn btn-link" to={`/logs?taskId=${task.id}`}>
                        {t("logs")}
                      </Link>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleDelete(task.id, task.taskName)}
                      >
                        {t("delete")}
                      </button>
                    </div>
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
