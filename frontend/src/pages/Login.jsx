import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AuthPage } from "../components/AuthPage";
import { TesterLogin } from "../components/TesterLogin";
import { Field, Loading } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useTitle } from "../hooks/useTitle";
import { withoutField } from "../utils/errors";

// Email and password form, used by the customer and the admin login.
export const LoginForm = ({ onLogin }) => {
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await onLogin(Object.fromEntries(new FormData(event.currentTarget)));
        } catch (err) {
            setError(err);
            setBusy(false);
        }
    };
    return (
        <form onSubmit={submit} onInput={(event) => setError((old) => withoutField(old, event.target.name))} noValidate className="mt-6 grid gap-4">
            {error && <p role="alert" className="rounded-lg bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark">{error.message}</p>}
            <Field label="Email" error={error?.fields.email}>{(props) => <input {...props} name="email" type="email" autoComplete="email" className="input" />}</Field>
            <Field label="Password" error={error?.fields.password}>{(props) => <input {...props} name="password" type="password" autoComplete="current-password" className="input" />}</Field>
            <button className="btn-primary mt-2" disabled={busy}>{busy ? "Logging in…" : "Login"}</button>
        </form>
    );
};

export const Login = () => {
    useTitle("Login");
    const { user, loading, login } = useAuth();
    const { state } = useLocation();
    if (loading) return <Loading />;
    if (user) return <Navigate to={user.role === "Admin" ? "/admin" : state?.from || "/"} replace />;
    return (
        <AuthPage title="Login">
            <LoginForm onLogin={login} />
            <p className="mt-6 text-sm">New to AquaMart? <Link to="/register" state={state} className="font-semibold text-sea hover:underline">Create an account</Link></p>
            <TesterLogin from={state?.from} />
        </AuthPage>
    );
};
