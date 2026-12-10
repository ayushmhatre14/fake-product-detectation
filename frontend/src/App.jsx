import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import AuthPage from "./pages/AuthPage";
import ManufacturerPage from "./pages/ManufacturerPage";
import SupplyChainPage from "./pages/SupplyChainPage";
import ScanPage from "./pages/ScanPage";
import VerifyPage from "./pages/VerifyPage";
import AdminPage from "./pages/AdminPage";

function ProtectedRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/scan" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-8">
            <Routes>
              <Route path="/" element={<ScanPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/scan" element={<ScanPage />} />
              <Route path="/verify/:id" element={<VerifyPage />} />
              <Route
                path="/manufacturer"
                element={
                  <ProtectedRoute roles={["manufacturer"]}>
                    <ManufacturerPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/supply-chain"
                element={
                  <ProtectedRoute roles={["manufacturer", "distributor", "retailer"]}>
                    <SupplyChainPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={["admin"]}>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
