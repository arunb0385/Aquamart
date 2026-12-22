import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { api, imageUrl } from "../api/client";
import { useToast } from "../context/ToastContext";
import { ProductForm } from "../pages/admin/Products";
import { Field, Modal } from "./ui";

const quick = [10, 25, 50];

// Adds to the stock that is there now, so orders placed in the meantime stay correct.
const AddStockModal = ({ product, onClose, onSaved }) => {
    const toast = useToast();
    const [qty, setQty] = useState("");
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            toast((await api("shop/adminProduct/addStock", { proId: product._id, qty: qty.trim() === "" ? null : Number(qty) })).msg);
            onSaved();
        } catch (err) {
            setError(err);
            setBusy(false);
        }
    };
    return (
        <Modal title="Add stock" onClose={onClose}>
            <form onSubmit={submit} noValidate className="grid gap-4">
                <div className="flex items-center gap-3">
                    <img src={imageUrl(product.image)} alt="" className="size-14 rounded-xl bg-foam object-cover" />
                    <div><p className="font-bold">{product.name}</p><p className="text-sm text-ink-soft">{product.stockQty} in stock now, sold per {product.unit}</p></div>
                </div>
                {error && !error.fields.qty && <p role="alert" className="rounded-xl bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark">{error.message}</p>}
                <Field label="How many to add" error={error?.fields.qty} hint={Number(qty) > 0 && Number.isInteger(Number(qty)) ? `New stock: ${product.stockQty + Number(qty)}` : ""}>
                    {(field) => <input {...field} data-first type="number" min={1} step={1} className="input" value={qty} onChange={(event) => { setQty(event.target.value); setError(null); }} />}
                </Field>
                <div className="flex flex-wrap gap-2">{quick.map((value) => <button key={value} type="button" className="btn-outline" onClick={() => { setQty(String(value)); setError(null); }}>+{value}</button>)}</div>
                <div className="flex justify-end gap-3"><button type="button" className="btn-outline" onClick={onClose}>Go back</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Add stock"}</button></div>
            </form>
        </Modal>
    );
};

export const LowStock = ({ products, total, onChange }) => {
    const toast = useToast();
    const [adding, setAdding] = useState(null);
    const [editing, setEditing] = useState(null);
    const [busy, setBusy] = useState("");

    const openEdit = async (proId) => {
        setBusy(proId);
        try {
            const [product, categories] = await Promise.all([api("shop/adminProduct/getById", { proId }), api("shop/adminCategory/list")]);
            setEditing({ product: product.rslt, categories: categories.rslt });
        } catch (error) {
            toast(error.message, "error");
        }
        setBusy("");
    };
    const saved = () => { setAdding(null); setEditing(null); onChange(); };

    return (
        <section className="card p-5">
            <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-lg">Low stock</h2>{total > products.length && <Link to="/admin/products?stock=low" className="text-sm font-semibold text-sea hover:underline">See all {total}</Link>}</div>
            {products.length ? (
                <ul className="divide-y divide-line text-sm">
                    {products.map((item) => (
                        <li key={item._id} className="flex items-center gap-3 py-2">
                            <img src={imageUrl(item.image)} alt="" className="size-11 shrink-0 rounded-lg bg-foam object-cover" />
                            <div className="min-w-0 flex-1">
                                <button className="block max-w-full text-left font-semibold text-sea hover:underline disabled:opacity-60" disabled={busy === item._id} onClick={() => openEdit(item._id)} aria-label={`Edit ${item.name}`}>{item.name}</button>
                                <p className="font-semibold text-coral">{item.stockQty === 0 ? "Sold out" : `${item.stockQty} left`}</p>
                            </div>
                            <button className="btn-outline shrink-0 !px-3" onClick={() => setAdding(item)} aria-label={`Add stock for ${item.name}`}><Plus className="size-4" />Add stock</button>
                        </li>
                    ))}
                </ul>
            ) : <p className="py-6 text-sm text-ink-soft">All active products have enough stock.</p>}
            {adding && <AddStockModal product={adding} onClose={() => setAdding(null)} onSaved={saved} />}
            {editing && <ProductForm {...editing} onClose={() => setEditing(null)} onSaved={saved} />}
        </section>
    );
};
