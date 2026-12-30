import { useCallback, useEffect, useState } from "react";
import {
  createTask,
  deleteTask,
  getHealth,
  listTasks,
  toggleTask,
} from "./api.js";
import "./App.css";

export default function App() {
  const [health, setHealth] = useState({ status: "loading", message: "正在检查服务状态…" });
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  const refreshHealth = useCallback(async () => {
    try {
      const data = await getHealth();
      setHealth({
        status: "ok",
        message: `服务正常 · MySQL: ${data.mysql} · Redis: ${data.redis}`,
      });
    } catch (err) {
      setHealth({ status: "error", message: `服务不可用: ${err.message}` });
    }
  }, []);

  const refreshTasks = useCallback(async () => {
    const data = await listTasks();
    setTasks(data);
  }, []);

  useEffect(() => {
    refreshHealth();
    refreshTasks().catch((err) => setError(err.message));
  }, [refreshHealth, refreshTasks]);

  async function handleSubmit(e) {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;

    try {
      setError("");
      await createTask(value);
      setTitle("");
      await refreshTasks();
    } catch (err) {
      setError(`添加失败: ${err.message}`);
    }
  }

  async function handleToggle(id) {
    try {
      setError("");
      await toggleTask(id);
      await refreshTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      setError("");
      await deleteTask(id);
      await refreshTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container">
      <header>
        <h1>Docker 学习任务清单</h1>
        <p className="subtitle">
          React + Vite · FastAPI · MySQL · Redis · Docker Compose
        </p>
      </header>

      <section className={`status-card ${health.status}`}>{health.message}</section>

      {error && <section className="status-card error">{error}</section>}

      <section className="form-card">
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="输入任务，例如：理解 React 多阶段 Dockerfile"
            maxLength={200}
            required
          />
          <button type="submit">添加</button>
        </form>
      </section>

      <section className="list-card">
        <h2>任务列表</h2>
        {tasks.length === 0 ? (
          <p className="hint">暂无任务，先添加一条吧。</p>
        ) : (
          <ul className="task-list">
            {tasks.map((task) => (
              <li key={task.id} className="task-item">
                <span className={`task-title${task.done ? " done" : ""}`}>
                  {task.title}
                </span>
                <div className="task-actions">
                  <button type="button" className="small" onClick={() => handleToggle(task.id)}>
                    {task.done ? "未完成" : "完成"}
                  </button>
                  <button
                    type="button"
                    className="small danger"
                    onClick={() => handleDelete(task.id)}
                  >
                    删除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer>
        <p>
          生产：nginx 服务 <code>dist/</code> · 开发：Vite HMR 代理 <code>/api</code>
        </p>
      </footer>
    </div>
  );
}
