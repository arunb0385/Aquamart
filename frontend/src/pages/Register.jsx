import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { AuthPage } from "../components/AuthPage";
import { Field, Loading } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useTitle } from "../hooks/useTitle";
import { withoutField } from "../utils/errors";

export const Register = () => {
    useTitle("Create account");
    const { user, loading, register } = useAuth();
    const { state } = useLocation();
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    if (loading) return <Loading />;
    if (user) return <Navigate to={user.role === "Admin" ? "/admin" : state?.from || "/"} replace />;

    const submit = async (event) => {
        event.preventDefault();
        const { confirm, ...data } = Object.fromEntries(new FormData(event.currentTarget));
        if (confirm !== data.password) {
            // The server is not asked yet, so empty fields are marked here together with the password.
            const empty = fields.filter(([key]) => key !== "confirm" && !data[key].trim()).map(([key, label]) => [key, `${label} is required`]);
            setError({ message: "Please check the highlighted fields", fields: { ...Object.fromEntries(empty), confirm: "Passwords do not match" } });
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await register(data);
        } catch (err) {
            setError(err);
            setBusy(false);
        }
    };
    const fields = [
        ["name", "Full name", "text", "name"],
        ["email", "Email", "email", "email"],
        ["mobileNo", "Mobile number", "tel", "tel-national", "10 digits, without +91"],
        ["password", "Password", "password", "new-password", "8 or more characters with uppercase, lowercase, number and special character"],
        ["confirm", "Confirm password", "password", "new-password"],
    ];
    return (
        <AuthPage title="Create your account">
            <form onSubmit={submit} onInput={(event) => setError((old) => withoutField(old, event.target.name))} noValidate className="mt-6 grid gap-4">
                {error && <p role="alert" className="rounded-lg bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark">{error.message}</p>}
                {fields.map(([name, label, type, autoComplete, hint]) => (
                    <Field key={name} label={label} hint={hint} error={error?.fields[name]}>{(props) => <input {...props} name={name} type={type} autoComplete={autoComplete} className="input" />}</Field>
                ))}
                <button className="btn-primary mt-2" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
            </form>
            <p className="mt-6 text-sm">Already registered? <Link to="/login" state={state} className="font-semibold text-sea hover:underline">Login</Link></p>
        </AuthPage>
    );
};
