const API_BASE = import.meta.env.VITE_API_URL || "/api";

export function getStoredToken() {
  return localStorage.getItem("fpd_token") || "";
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  register: (body) => request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body) => request("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  listProducts: () => request("/products"),
  getProduct: (id) => request(`/products/${id}`),
  createProduct: (body) => request("/products", { method: "POST", body: JSON.stringify(body) }),
  transferProduct: (id, body) =>
    request(`/products/${id}/transfer`, { method: "POST", body: JSON.stringify(body) }),
  markSold: (id) => request(`/products/${id}/sold`, { method: "POST" }),
  verifyProduct: (id) => request(`/verify/${id}`),
  submitReport: (body) => request("/reports", { method: "POST", body: JSON.stringify(body) }),
  getAdminStats: () => request("/admin/stats"),
  getAdminScans: () => request("/admin/scans"),
  flagProduct: (id, flagged) =>
    request(`/admin/products/${id}/flag`, {
      method: "POST",
      body: JSON.stringify({ flagged }),
    }),
};
