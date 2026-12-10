import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { ChainBadge, StatusBadge } from "../components/Badges";

export default function ManufacturerPage() {
  const [name, setName] = useState("");
  const [batchId, setBatchId] = useState("");
  const [chain, setChain] = useState("ethereum");
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchProducts() {
    try {
      const data = await api.listProducts();
      setProducts(data.products || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    fetchProducts();
  }, []);

  async function handleRegister(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.createProduct({ name, batchId, chain });
      setSelectedProduct(data.product);
      setName("");
      setBatchId("");
      await fetchProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="mb-1 text-xl font-bold text-slate-900">
            Register New Product
          </h1>
          <p className="mb-4 text-sm text-slate-600">
            Generates a unique 32-byte ID, records it on-chain, and creates a QR code.
          </p>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Product Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Smart Watch X1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Batch ID
              </label>
              <input
                type="text"
                required
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                placeholder="BATCH-2026-01"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Blockchain
              </label>
              <select
                value={chain}
                onChange={(e) => setChain(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="ethereum">Ethereum (Solidity)</option>
                <option value="algorand">Algorand (ARC-4 Box Storage)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading ? "Submitting Transaction..." : "Register On-Chain"}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-lg font-bold text-slate-900">Product QR Code</h2>
          {selectedProduct ? (
            <div className="flex flex-col items-center text-center">
              <div className="mb-2 flex items-center gap-2">
                <span className="font-semibold text-slate-900">
                  {selectedProduct.name}
                </span>
                <ChainBadge chain={selectedProduct.chain} />
                <StatusBadge status={selectedProduct.status} />
              </div>
              <img
                src={selectedProduct.qrDataUrl}
                alt={`QR for ${selectedProduct.productId}`}
                className="my-3 h-52 w-52 rounded-lg border border-slate-200 p-2"
              />
              <p className="mb-3 break-all rounded bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-700">
                {selectedProduct.productId}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <a
                  href={selectedProduct.qrDataUrl}
                  download={`qr-${selectedProduct.productId.slice(0, 10)}.png`}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                >
                  Download QR
                </a>
                <Link
                  to={`/verify/${selectedProduct.productId}`}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open Verify Page
                </Link>
              </div>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-slate-500">
              Register a product or select one from the table below to preview and download its QR code.
            </p>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Registered Products ({products.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 pr-4">Batch</th>
                <th className="py-2 pr-4">Chain</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Product ID</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.productId}>
                  <td className="py-3 pr-4 font-medium text-slate-900">{p.name}</td>
                  <td className="py-3 pr-4 text-slate-600">{p.batchId}</td>
                  <td className="py-3 pr-4">
                    <ChainBadge chain={p.chain} />
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                    {p.productId.slice(0, 14)}...{p.productId.slice(-6)}
                  </td>
                  <td className="py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(p)}
                        className="rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                      >
                        Show QR
                      </button>
                      <Link
                        to={`/verify/${p.productId}`}
                        className="rounded bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                      >
                        Verify
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No products registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
