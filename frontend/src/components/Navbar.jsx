import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="bg-slate-900 text-white shadow">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="text-lg font-bold tracking-tight text-white">
          ChainVerify <span className="text-xs font-normal text-slate-300">ETH + ALGO</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-4 text-sm">
          <Link to="/scan" className="text-slate-200 hover:text-white">
            Scan / Verify
          </Link>

          {user?.role === "manufacturer" && (
            <Link to="/manufacturer" className="text-slate-200 hover:text-white">
              Manufacturer
            </Link>
          )}

          {(user?.role === "manufacturer" ||
            user?.role === "distributor" ||
            user?.role === "retailer") && (
            <Link to="/supply-chain" className="text-slate-200 hover:text-white">
              Transfer / Sell
            </Link>
          )}

          {user?.role === "admin" && (
            <Link to="/admin" className="text-slate-200 hover:text-white">
              Admin Dashboard
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-3 border-l border-slate-700 pl-3">
              <span className="rounded bg-slate-800 px-2 py-1 text-xs capitalize text-slate-200">
                {user.name} ({user.role})
              </span>
              <button
                onClick={handleLogout}
                className="rounded bg-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-600"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Login / Register
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
