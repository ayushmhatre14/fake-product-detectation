import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { ChainBadge, StatusBadge, VerdictBadge } from "../components/Badges";

export default function VerifyPage() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [reportStatus, setReportStatus] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .verifyProduct(id)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleReport(e) {
    e.preventDefault();
    setReportStatus("");
    try {
      await api.submitReport({ productId: id, note });
      setNote("");
      setReportStatus("Thank you. Your report has been recorded for admin review.");
    } catch (err) {
      setReportStatus(err.message);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Querying blockchain state and verification rules...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <VerdictBadge verdict={result.verdict} />
          <div className="flex items-center gap-2">
            {result.chain && <ChainBadge chain={result.chain} />}
            {result.status && <StatusBadge status={result.status} />}
          </div>
        </div>

        <p className="mt-4 text-base font-medium text-slate-800">{result.message}</p>

        <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase text-slate-500">Product Name</dt>
            <dd className="font-semibold text-slate-900">{result.name || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-500">Batch ID</dt>
            <dd className="font-semibold text-slate-900">{result.batchId || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-500">Scan Count (Pre-Sale / Total)</dt>
            <dd className="font-semibold text-slate-900">
              {result.scanCount}
              {result.status === "Sold"
                ? ` (Post-sale scans: ${result.postSaleScanCount})`
                : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-500">Manufacturer Address</dt>
            <dd className="break-all font-mono text-xs text-slate-700">
              {result.manufacturer || "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase text-slate-500">32-Byte Product ID</dt>
            <dd className="break-all font-mono text-xs text-slate-700">
              {result.productId}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">Product Journey</h2>
        {result.journey && result.journey.length > 0 ? (
          <ol className="relative ml-3 space-y-6 border-l-2 border-slate-200 pl-6">
            {result.journey.map((step, idx) => (
              <li key={step._id || idx} className="relative">
                <span className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-indigo-600" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold capitalize text-slate-900">
                    {step.action}
                  </span>
                  <StatusBadge status={step.status} />
                  <span className="text-xs text-slate-500">
                    by {step.actorRole} · {new Date(step.timestamp).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 break-all font-mono text-xs text-slate-600">
                  Tx: {step.txId}{" "}
                  {step.explorerUrl && (
                    <a
                      href={step.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-2 font-sans font-semibold text-indigo-600 hover:underline"
                    >
                      View on Explorer →
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">No supply-chain journey recorded.</p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-lg font-bold text-slate-900">
          Report Suspicious Product
        </h2>
        <p className="mb-3 text-sm text-slate-600">
          If the packaging or QR code looks tampered or duplicated, send a note to the admin team.
        </p>
        <form onSubmit={handleReport} className="space-y-3">
          <textarea
            required
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Describe where you found this item and why it looks suspicious..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
            >
              Submit Report
            </button>
            <Link to="/scan" className="text-sm font-medium text-indigo-600 hover:underline">
              Scan another product
            </Link>
          </div>
          {reportStatus && <p className="text-sm text-slate-700">{reportStatus}</p>}
        </form>
      </div>
    </div>
  );
}
