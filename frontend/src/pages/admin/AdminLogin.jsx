import { Link, Navigate, useLocation } from "react-router-dom";
import { Logo } from "../../components/Logo";
import { TesterLogin } from "../../components/TesterLogin";
import { Loading } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useTitle } from "../../hooks/useTitle";
import { LoginForm } from "../Login";

export const AdminLogin = () => {
    useTitle("Admin login");
    const { user, isAdmin, loading, adminLogin, logout } = useAuth();
    const { state } = useLocation();
    if (loading) return <Loading />;
    if (isAdmin) return <Navigate to={state?.from || "/admin"} replace />;
    return (
        <main className="grid min-h-dvh place-items-center bg-ink px-4 py-10">
            <div className="w-full max-w-md">
                <div className="mb-6 flex justify-center"><Logo /></div>
                <div className="rounded-3xl bg-white p-6 sm:p-10">
                    <h1 className="text-4xl">Admin login</h1>
                    {/* One browser holds one login. The customer is logged out first, so no session is left open. */}
                    {user ? (
                        <div className="mt-4">
                            <p className="text-ink-soft [overflow-wrap:anywhere]">You are logged in as the customer <b className="text-ink">{user.name}</b>. Log out to continue as an admin.</p>
                            <button className="btn-primary mt-5 w-full" onClick={() => logout().catch(() => {})}>Logout and continue</button>
                        </div>
                    ) : <><LoginForm onLogin={adminLogin} /><TesterLogin /></>}
                    <p className="mt-6 text-sm"><Link to="/" className="font-semibold text-sea hover:underline">Go to the store</Link></p>
                </div>
            </div>
        </main>
    );
};
