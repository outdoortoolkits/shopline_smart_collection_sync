import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  api,
  defaultApiConfig,
  parseApiConfig,
  type CollectionRef,
  type ShoplineApiConfig,
  type TaskPayload,
} from "../api/client";
import { useI18n } from "../i18n/context";

export default function TaskEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const isNew = !id || id === "new";

  const cronPresets = [
    { labelKey: "cronDaily2" as const, value: "0 2 * * *" },
    { labelKey: "cronDaily6" as const, value: "0 6 * * *" },
    { labelKey: "cronEvery6h" as const, value: "0 */6 * * *" },
    { labelKey: "cronHourly" as const, value: "0 * * * *" },
  ];

  const [taskName, setTaskName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [sourceCollection, setSourceCollection] = useState("");
  const [targetCollection, setTargetCollection] = useState("");
  const [topN, setTopN] = useState(20);
  const [metafieldNamespace, setMetafieldNamespace] = useState("custom");
  const [metafieldKey, setMetafieldKey] = useState("promotion_flag");
  const [metafieldValue, setMetafieldValue] = useState("promotion");
  const [cron, setCron] = useState("0 2 * * *");
  const [apiConfig, setApiConfig] = useState<ShoplineApiConfig>(defaultApiConfig());
  const [collections, setCollections] = useState<CollectionRef[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isNew) return;
    api
      .getTask(id!)
      .then((task) => {
        setTaskName(task.taskName);
        setEnabled(task.enabled);
        setSourceCollection(task.sourceCollection);
        setTargetCollection(task.targetCollection);
        setTopN(task.topN);
        setMetafieldNamespace(task.metafieldNamespace);
        setMetafieldKey(task.metafieldKey);
        setMetafieldValue(task.metafieldValue);
        setCron(task.cron);
        setApiConfig(parseApiConfig(task.apiConfig));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const updateApiField = (key: keyof Omit<ShoplineApiConfig, "storefrontContext">, value: string) => {
    setApiConfig((prev) => ({ ...prev, [key]: value }));
  };

  const updateContextField = (
    key: keyof ShoplineApiConfig["storefrontContext"],
    value: string
  ) => {
    setApiConfig((prev) => ({
      ...prev,
      storefrontContext: { ...prev.storefrontContext, [key]: value },
    }));
  };

  const loadCollections = async () => {
    setError(null);
    const payload = buildPayload();
    try {
      let taskId = id;
      if (isNew) {
        const created = await api.createTask(payload);
        taskId = created.id;
        navigate(`/tasks/${created.id}`, { replace: true });
      } else {
        await api.updateTask(id!, payload);
      }
      const list = await api.fetchCollections(taskId!);
      setCollections(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const buildPayload = (): TaskPayload => ({
    taskName,
    enabled,
    sourceCollection,
    targetCollection,
    topN,
    metafieldNamespace,
    metafieldKey,
    metafieldValue,
    cron,
    apiConfig,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = buildPayload();
      if (isNew) {
        await api.createTask(payload);
      } else {
        await api.updateTask(id!, payload);
      }
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="empty">{t("loading")}</p>;

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <h2 style={{ margin: 0 }}>{isNew ? t("newTask") : t("editTask")}</h2>
      {error && <div className="error-banner">{error}</div>}

      <div className="form-section">
        <h3>{t("sectionBasic")}</h3>
        <div className="two-col">
          <div className="form-row">
            <label>{t("taskName")}</label>
            <input
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              required
            />
          </div>
          <div className="form-row toggle">
            <input
              type="checkbox"
              id="enabled"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <label htmlFor="enabled">{t("enableTask")}</label>
          </div>
        </div>
        <div className="form-row">
          <label>{t("cronSchedule")}</label>
          <select
            value={cronPresets.find((p) => p.value === cron)?.value ?? ""}
            onChange={(e) => {
              if (e.target.value) setCron(e.target.value);
            }}
          >
            <option value="">{t("cronCustom")}</option>
            {cronPresets.map((p) => (
              <option key={p.value} value={p.value}>
                {t(p.labelKey)}
              </option>
            ))}
          </select>
          <input value={cron} onChange={(e) => setCron(e.target.value)} />
        </div>
      </div>

      <div className="form-section">
        <h3>{t("sectionApi")}</h3>
        <div className="form-grid">
          <div className="form-row">
            <label>{t("storeHandle")}</label>
            <input
              value={apiConfig.storeHandle}
              onChange={(e) => updateApiField("storeHandle", e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>{t("storefrontToken")}</label>
            <input
              type="password"
              value={apiConfig.storefrontAccessToken}
              onChange={(e) => updateApiField("storefrontAccessToken", e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>{t("adminToken")}</label>
            <input
              type="password"
              value={apiConfig.adminAccessToken}
              onChange={(e) => updateApiField("adminAccessToken", e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>{t("apiVersion")}</label>
            <input
              value={apiConfig.apiVersion ?? "v20260901"}
              onChange={(e) => updateApiField("apiVersion", e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <h3>{t("sectionContext")}</h3>
        <p className="hint">{t("contextHint")}</p>
        <div className="three-col">
          <div className="form-row">
            <label>{t("contextCountry")}</label>
            <input
              value={apiConfig.storefrontContext.country}
              onChange={(e) => updateContextField("country", e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>{t("contextLanguage")}</label>
            <input
              value={apiConfig.storefrontContext.language}
              onChange={(e) => updateContextField("language", e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>{t("contextSaleChannel")}</label>
            <input
              value={apiConfig.storefrontContext.saleChannel}
              onChange={(e) => updateContextField("saleChannel", e.target.value)}
              required
            />
          </div>
        </div>
        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-secondary" onClick={loadCollections}>
            {t("fetchCollections")}
          </button>
        </div>
      </div>

      <div className="form-section">
        <h3>{t("sectionCollections")}</h3>
        <p className="hint">{t("collectionsHint")}</p>
        <div className="two-col">
          <div className="form-row">
            <label>{t("sourceCollection")}</label>
            {collections.length > 0 ? (
              <select
                value={sourceCollection}
                onChange={(e) => setSourceCollection(e.target.value)}
                required
              >
                <option value="">{t("selectPlaceholder")}</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={sourceCollection}
                onChange={(e) => setSourceCollection(e.target.value)}
                placeholder={t("collectionIdPlaceholder")}
                required
              />
            )}
          </div>
          <div className="form-row">
            <label>{t("targetCollection")}</label>
            {collections.length > 0 ? (
              <select
                value={targetCollection}
                onChange={(e) => setTargetCollection(e.target.value)}
                required
              >
                <option value="">{t("selectPlaceholder")}</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={targetCollection}
                onChange={(e) => setTargetCollection(e.target.value)}
                required
              />
            )}
          </div>
        </div>
        <div className="form-row" style={{ maxWidth: 200 }}>
          <label>{t("topN")}</label>
          <input
            type="number"
            min={1}
            max={250}
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            required
          />
        </div>
      </div>

      <div className="form-section">
        <h3>{t("sectionMetafield")}</h3>
        <div className="two-col">
          <div className="form-row">
            <label>{t("metafieldNamespace")}</label>
            <input
              value={metafieldNamespace}
              onChange={(e) => setMetafieldNamespace(e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label>{t("metafieldKey")}</label>
            <input
              value={metafieldKey}
              onChange={(e) => setMetafieldKey(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="form-row">
          <label>{t("metafieldValue")}</label>
          <input
            value={metafieldValue}
            onChange={(e) => setMetafieldValue(e.target.value)}
          />
        </div>
      </div>

      <div className="actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? t("saving") : t("save")}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => navigate("/")}
        >
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
