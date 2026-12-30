const API_BASE = "/api";

export async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }
  if (response.status === 204) {
    return null;
  }
  return response.json();
}

export function getHealth() {
  return fetchJson(`${API_BASE}/health`);
}

export function listTasks() {
  return fetchJson(`${API_BASE}/tasks`);
}

export function createTask(title) {
  return fetchJson(`${API_BASE}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
}

export function toggleTask(id) {
  return fetchJson(`${API_BASE}/tasks/${id}`, { method: "PATCH" });
}

export function deleteTask(id) {
  return fetchJson(`${API_BASE}/tasks/${id}`, { method: "DELETE" });
}
