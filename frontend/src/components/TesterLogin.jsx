import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useApi } from "../hooks/useApi";

// One-click login for people who test the app. The server decides whether it is available (demoLogin in config/.env).
export const TesterLogin = ({ from }) => {
    const { data } = useApi("common/demo/info");
    const { demoLogin } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    if (!data?.enabled) return null;

    const enter = async (type) => {
        setBusy(true);
        try {
            await demoLogin(type);
            navigate(type === "admin" ? "/admin" : from || "/", { replace: true });
        } catch (error) {
            toast(error.message, "error");
            setBusy(false);
        }
    };
    const button = "inline-flex min-h-11 items-center font-semibold text-sea underline underline-offset-4 hover:no-underline disabled:opacity-50";
    return (
        <div className="mt-6 border-t border-line pt-4 text-sm">
            <p className="text-ink-soft">Testing the app? Continue without an account:</p>
            <div className="flex flex-wrap gap-x-6">
                <button type="button" className={button} disabled={busy} onClick={() => enter("customer")}>Tester customer</button>
                <button type="button" className={button} disabled={busy} onClick={() => enter("admin")}>Tester admin</button>
            </div>
        </div>
    );
};
