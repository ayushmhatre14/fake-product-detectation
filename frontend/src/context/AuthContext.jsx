import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("fpd_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  function saveAuth(token, userData) {
    localStorage.setItem("fpd_token", token);
    localStorage.setItem("fpd_user", JSON.stringify(userData));
    setUser(userData);
  }

  function logout() {
    localStorage.removeItem("fpd_token");
    localStorage.removeItem("fpd_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, saveAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
