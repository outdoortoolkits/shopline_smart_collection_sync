import { Link, Route, Routes } from "react-router-dom";
import LanguageSwitcher from "./components/LanguageSwitcher";
import { useI18n } from "./i18n/context";
import TaskList from "./pages/TaskList";
import TaskEdit from "./pages/TaskEdit";
import Logs from "./pages/Logs";

export default function App() {
  const { t } = useI18n();

  return (
    <div className="layout">
      <header>
        <h1>{t("appTitle")}</h1>
        <nav>
          <Link to="/">{t("navTasks")}</Link>
          <Link to="/tasks/new">{t("navNewTask")}</Link>
          <Link to="/logs">{t("navLogs")}</Link>
          <LanguageSwitcher />
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<TaskList />} />
        <Route path="/tasks/new" element={<TaskEdit />} />
        <Route path="/tasks/:id" element={<TaskEdit />} />
        <Route path="/logs" element={<Logs />} />
      </Routes>
    </div>
  );
}
