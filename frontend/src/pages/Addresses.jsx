import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { AddressModal, AddressText, EditButton, emptyAddress, LabelBadge } from "../components/AddressParts";
import { ConfirmModal, EmptyState, ErrorState, Loading } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useApi } from "../hooks/useApi";
import { useTitle } from "../hooks/useTitle";

export const Addresses = () => {
    useTitle("My addresses");
    const { user } = useAuth();
    const toast = useToast();
    const { data, error, reload } = useApi("shop/address/list");
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = async (path, proId) => {
        setBusy(true);
        try {
            toast((await api(`shop/address/${path}`, { proId })).msg);
            await reload();
        } catch (err) {
            toast(err.message, "error");
        }
        setDeleting(null);
        setBusy(false);
    };
    const addNew = () => setEditing({ ...emptyAddress(user), label: "Home" });

    return (
        <div className="container-page !max-w-5xl py-8 sm:py-10">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-3xl sm:text-4xl">My addresses</h1>
                {data?.length > 0 && <button className="btn-primary" onClick={addNew}><Plus className="size-5" />Add address</button>}
            </div>
            {error && <ErrorState error={error} onRetry={reload} />}
            {!data && !error && <Loading />}
            {data?.length === 0 && <EmptyState title="No saved addresses" text="Save an address once and choose it with one click at checkout."><button className="btn-primary mt-2" onClick={addNew}>Add address</button></EmptyState>}
            <ul className="grid gap-4 md:grid-cols-2">
                {data?.map((address) => (
                    <li key={address._id} className="card flex flex-col p-5">
                        <LabelBadge address={address} />
                        <div className="mt-2 flex-1"><AddressText address={address} /></div>
                        <div className="mt-3 flex flex-wrap items-center gap-x-5 border-t border-line pt-2">
                            <EditButton address={address} onClick={() => setEditing(address)} />
                            <button className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ink-soft hover:text-coral-dark" onClick={() => setDeleting(address)} aria-label={`Delete ${address.label} address, ${address.line1}`}><Trash2 className="size-4" />Delete</button>
                            {!address.isDefault && <button className="min-h-11 font-semibold text-sea hover:underline" disabled={busy} onClick={() => run("setDefault", address._id)}>Set as default</button>}
                        </div>
                    </li>
                ))}
            </ul>
            {editing && <AddressModal address={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
            {deleting && <ConfirmModal title="Delete this address?" text={`${deleting.line1}, ${deleting.city} ${deleting.pincode}. Your earlier orders do not change.`} action="Delete" busy={busy} onConfirm={() => run("delete", deleting._id)} onClose={() => setDeleting(null)} />}
        </div>
    );
};
