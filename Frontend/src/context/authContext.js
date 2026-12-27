import React, { useState, useContext, createContext } from "react";
import toast from "react-hot-toast";

const AuthContext = createContext(null);

// This checks expiry only for UI state. The server verifies signature and identity.
export function validSession(token) {
  if (typeof token !== "string" || token.split(".").length !== 3) return false;
  try {
    const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof claims.exp === "number" && claims.exp * 1000 > Date.now();
  } catch (_) { return false; }
}
export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem("token");
    if (validSession(stored)) return stored;
    localStorage.removeItem("token");
    return null;
  });
  const login = (value) => {
    if (!validSession(value)) throw new Error("Invalid session");
    localStorage.setItem("token", value);
    setToken(value);
  };
  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    toast.success("Signed out");
  };
  return (
    <AuthContext.Provider value={{ token, isLoggedIn: validSession(token), login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
export const useAuth = () => useContext(AuthContext);
