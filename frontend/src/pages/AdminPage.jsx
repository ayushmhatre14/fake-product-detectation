import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api";
import { ChainBadge } from "../components/Badges";

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [scans, setScans] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [statsRes, scansRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminScans(),
      ]);
      setStats(statsRes);
      setScans(scansRes.scans || []);
      setReports(scansRes.reports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleToggleFlag(productId, currentFlagged) {
    try {
      await api.flagProduct(productId, !currentFlagged);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading admin analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const t = stats?.totals || {};
  const cards = [
    { label: "Total Products", value: t.totalProducts || 0, color: "text-slate-900" },
    { label: "Total Scans", value: t.totalScans || 0, color: "text-indigo-700" },
    { label: "Genuine Scans", value: t.genuineScans || 0, color: "text-emerald-700" },
    { label: "Already Sold", value: t.alreadySoldScans || 0, color: "text-amber-600" },
    { label: "Suspicious Scans", value: t.suspiciousScans || 0, color: "text-red-600" },
    { label: "Reports", value: t.totalReports || 0, color: "text-slate-700" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Admin Monitoring Dashboard</h1>
        <button
          type="button"
          onClick={loadDashboard}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium uppercase text-slate-500">{card.label}</p>
            <p className={`mt-1 text-2xl font-bold ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Scans Per Day</h2>
        {stats?.scansPerDay?.length > 0 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.scansPerDay}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="genuine" name="Genuine" fill="#059669" />
                <Bar dataKey="alreadySold" name="Already Sold" fill="#f59e0b" />
                <Bar dataKey="suspicious" name="Suspicious" fill="#dc2626" />
                <Bar dataKey="notFound" name="Not Found" fill="#64748b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            No scan history available yet.
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Suspicious & Already-Sold Scans ({scans.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 pr-4">Chain</th>
                <th className="py-2 pr-4">Verdict</th>
                <th className="py-2 pr-4">Product ID</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scans.map((scan) => (
                <tr key={scan._id}>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {new Date(scan.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {scan.productName}
                  </td>
                  <td className="py-3 pr-4">
                    <ChainBadge chain={scan.chain} />
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        scan.verdict === "SUSPICIOUS"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {scan.verdict}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                    <Link
                      to={`/verify/${scan.productId}`}
                      className="text-indigo-600 hover:underline"
                    >
                      {scan.productId.slice(0, 14)}...
                    </Link>
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => handleToggleFlag(scan.productId, scan.flagged)}
                      className={`rounded px-3 py-1 text-xs font-semibold text-white ${
                        scan.flagged
                          ? "bg-slate-600 hover:bg-slate-500"
                          : "bg-red-600 hover:bg-red-500"
                      }`}
                    >
                      {scan.flagged ? "Unflag" : "Flag"}
                    </button>
                  </td>
                </tr>
              ))}
              {scans.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No suspicious or already-sold scans recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Customer Reports ({reports.length})
        </h2>
        <div className="space-y-3">
          {reports.map((rep) => (
            <div
              key={rep._id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 p-3"
            >
              <div>
                <Link
                  to={`/verify/${rep.productId}`}
                  className="font-mono text-xs font-semibold text-indigo-600 hover:underline"
                >
                  {rep.productId}
                </Link>
                <p className="mt-1 text-sm text-slate-800">{rep.note}</p>
              </div>
              <span className="text-xs text-slate-500">
                {new Date(rep.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
          {reports.length === 0 && (
            <p className="text-sm text-slate-500">No customer reports submitted.</p>
          )}
        </div>
      </section>
    </div>
  );
}
