import { createContext, useContext, useMemo, useState } from "react";
import { apiClient } from "../services/apiClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("blood_bank_user");
    return stored ? JSON.parse(stored) : null;
  });

  async function login(identifier, password) {
    const response = await apiClient.post("/auth/login", { identifier, password });
    localStorage.setItem("blood_bank_token", response.data.data.token);
    localStorage.setItem("blood_bank_user", JSON.stringify(response.data.data.user));
    setUser(response.data.data.user);
  }

  async function logout() {
    try {
      await apiClient.post("/auth/logout");
    } catch (error) {
      if (error.response?.status !== 401) throw error;
    }
    localStorage.removeItem("blood_bank_token");
    localStorage.removeItem("blood_bank_user");
    setUser(null);
  }

  const value = useMemo(() => ({ user, login, logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
