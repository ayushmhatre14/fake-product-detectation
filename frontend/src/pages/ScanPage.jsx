import { useState } from "react";
import { useNavigate } from "react-router-dom";
import QrScannerBox from "../components/QrScannerBox";

export default function ScanPage() {
  const [manualId, setManualId] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  function goToVerify(raw) {
    const clean = String(raw || "").trim().toLowerCase();
    const match = clean.match(/0x[0-9a-f]{64}/);
    if (!match) {
      setError("Please enter a valid 32-byte 0x-prefixed product ID.");
      return;
    }
    navigate(`/verify/${match[0]}`);
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-1 text-2xl font-bold text-slate-900">
          Verify Product Authenticity
        </h1>
        <p className="mb-5 text-sm text-slate-600">
          Scan the product QR code with your camera, upload a QR image, or paste the 32-byte product ID below.
        </p>

        <QrScannerBox onScan={(id) => navigate(`/verify/${id}`)} />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            goToVerify(manualId);
          }}
          className="mt-6 space-y-3"
        >
          <label className="block text-sm font-medium text-slate-700">
            Or enter Product ID / Verify URL
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="0x..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Verify
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>
      </div>
    </div>
  );
}
