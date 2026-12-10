import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { ChainBadge, StatusBadge } from "../components/Badges";
import QrScannerBox from "../components/QrScannerBox";

export default function SupplyChainPage() {
  const { user } = useAuth();
  const [productId, setProductId] = useState("");
  const [details, setDetails] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadProducts() {
    try {
      const data = await api.listProducts();
      setProducts(data.products || []);
    } catch {
      // Ignore if list fails
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  async function handleLookup(idToLoad) {
    const cleanId = (idToLoad || productId).trim().toLowerCase();
    if (!cleanId) return;
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await api.getProduct(cleanId);
      setDetails(data);
      setProductId(cleanId);
    } catch (err) {
      setDetails(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleTransfer(toRole) {
    if (!details?.product?.productId) return;
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await api.transferProduct(details.product.productId, { toRole });
      setMessage(`Transferred! Status is now ${data.product.status}`);
      await handleLookup(details.product.productId);
      await loadProducts();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  async function handleMarkSold() {
    if (!details?.product?.productId) return;
    setError("");
    setMessage("");
    setLoading(true);
    try {
      await api.markSold(details.product.productId);
      setMessage("Product marked as Sold on-chain.");
      await handleLookup(details.product.productId);
      await loadProducts();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-1 text-xl font-bold text-slate-900">
          Supply Chain Operations ({user?.role})
        </h1>
        <p className="mb-4 text-sm text-slate-600">
          Enter or scan a product ID to transfer custody or mark a unit as sold.
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              Product ID (32-byte hex)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                placeholder="0x..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleLookup()}
                disabled={loading}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Load
              </button>
            </div>

            {products.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Or pick a recent product:
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) handleLookup(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Select a product --</option>
                  {products.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.name} ({p.chain} · {p.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <QrScannerBox onScan={(id) => handleLookup(id)} />
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {message}
          </div>
        )}
      </div>

      {details?.product && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {details.product.name}
              </h2>
              <p className="text-sm text-slate-600">
                Batch: {details.product.batchId}
              </p>
              <p className="mt-1 break-all font-mono text-xs text-slate-500">
                {details.product.productId}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <ChainBadge chain={details.product.chain} />
              <StatusBadge status={details.product.status} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {user?.role === "manufacturer" && details.product.status === "Manufactured" && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleTransfer("distributor")}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  Transfer to Distributor (InTransit)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleTransfer("retailer")}
                  className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-500 disabled:opacity-50"
                >
                  Transfer to Retailer (Retail)
                </button>
              </>
            )}

            {user?.role === "distributor" && details.product.status === "InTransit" && (
              <button
                type="button"
                disabled={loading}
                onClick={() => handleTransfer("retailer")}
                className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-500 disabled:opacity-50"
              >
                Transfer to Retailer (Retail)
              </button>
            )}

            {user?.role === "retailer" && details.product.status === "Retail" && (
              <button
                type="button"
                disabled={loading}
                onClick={handleMarkSold}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Mark as Sold
              </button>
            )}

            {details.product.status === "Sold" && (
              <p className="text-sm font-medium text-emerald-700">
                This unit is already marked as Sold. No further transfers allowed.
              </p>
            )}

            {details.product.status !== "Sold" &&
              !(
                (user?.role === "manufacturer" && details.product.status === "Manufactured") ||
                (user?.role === "distributor" && details.product.status === "InTransit") ||
                (user?.role === "retailer" && details.product.status === "Retail")
              ) && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {details.product.status === "Manufactured" &&
                    "Currently held by Manufacturer. Log in as Manufacturer to transfer it to Distributor or Retailer."}
                  {details.product.status === "InTransit" &&
                    "Currently InTransit (held by Distributor). Log in as Distributor to transfer it to Retailer."}
                  {details.product.status === "Retail" &&
                    "Currently at Retail (held by Retailer). Log in as Retailer to Mark as Sold."}
                </p>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
