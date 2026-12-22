import { useState } from "react";
import { api } from "../api/client";
import { useToast } from "../context/ToastContext";

// Shared add/edit form logic for the admin screens.
export const useRecordForm = (path, initial, onSaved) => {
    const toast = useToast();
    const [form, setForm] = useState(initial);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const set = (key) => (value) => setForm((old) => ({ ...old, [key]: value?.target ? (value.target.type === "checkbox" ? value.target.checked : value.target.value) : value }));

    const save = async (body) => {
        setBusy(true);
        setError(null);
        try {
            const { msg } = await api(path, body);
            toast(msg);
            onSaved();
        } catch (err) {
            setError(err);
            setBusy(false);
        }
    };
    return { form, set, error, busy, save };
};
