import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, token } from "../api/client";
import { useToast } from "./ToastContext";

// Admins and customers have separate accounts and APIs.
const accountApi = (name) => `common/${token.role() === "Admin" ? "user" : "customer"}/${name}`;

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const toast = useToast();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(Boolean(token.get()));

    useEffect(() => {
        const clearSession = (event) => { token.clear(); setUser(null); if (event.detail) toast(event.detail, "error"); };
        // Another tab logged in or out: load this tab again, so it never mixes two accounts.
        const otherTab = (event) => { if (event.key === token.key || event.key === null) window.location.reload(); };
        window.addEventListener("aquamart:logout", clearSession);
        window.addEventListener("storage", otherTab);
        if (token.get()) {
            api(accountApi("profile")).then(({ rslt }) => setUser(rslt)).catch(() => {}).finally(() => setLoading(false));
        }
        return () => { window.removeEventListener("aquamart:logout", clearSession); window.removeEventListener("storage", otherTab); };
    }, [toast]);

    const start = useCallback(async (path, body) => {
        const { rslt } = await api(path, body);
        token.set(rslt.token);
        setUser(rslt.user);
        return rslt.user;
    }, []);

    const value = useMemo(() => ({
        user,
        loading,
        isAdmin: user?.role === "Admin",
        isCustomer: user?.role === "Customer",
        login: (body) => start("auth/cust/signIn", body),
        adminLogin: (body) => start("auth/admin/signIn", body),
        register: (body) => start("auth/cust/signUp", body),
        // type: "customer" or "admin"
        demoLogin: (type) => start(`auth/demo/${type}`, {}),
        logout: async () => {
            try {
                await api(accountApi("signOut"));
            } finally {
                token.clear();
                setUser(null);
            }
        },
    }), [user, loading, start]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
