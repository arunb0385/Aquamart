import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, imageUrl } from "../../api/client";
import { DataTable, FilterSelect, PageHead, SearchInput } from "../../components/AdminParts";
import { ImageField } from "../../components/ImageField";
import { Badge, ConfirmModal, Field, Modal } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { useRecordForm } from "../../hooks/useRecordForm";
import { useTitle } from "../../hooks/useTitle";
import { money, perUnit } from "../../utils/format";

const units = ["kg", "500 g", "250 g", "piece", "pack"];
const empty = { name: "", description: "", category: "", image: "", price: "", mrp: "", unit: "kg", stockQty: "", status: "Active", isFeatured: false, isFreshCatch: false };
const toNumber = (value) => (String(value).trim() === "" ? undefined : Number(value));

export const ProductForm = ({ product, categories, onClose, onSaved }) => {
    const { form, set, error, busy, save } = useRecordForm("shop/adminProduct/addUpd",
        product ? { ...product, category: product.category?._id || "", mrp: product.mrp ?? "" } : empty, onSaved);

    const submit = (event) => {
        event.preventDefault();
        const { name, description, category, image, unit, status, isFeatured, isFreshCatch } = form;
        const stockQty = toNumber(form.stockQty);
        // Send stock only when it was edited. Orders may have changed it since the form was opened.
        const isStockChanged = !product || stockQty !== product.stockQty;
        save({
            ...(product && { proId: product._id, editNo: product.editNo || 0 }), name, description, category, image, unit, status, isFeatured, isFreshCatch,
            price: toNumber(form.price) ?? null, mrp: toNumber(form.mrp) ?? null, ...(isStockChanged && { stockQty: stockQty ?? null }),
        });
    };
    const input = (key, label, props = {}, className = "") => (
        <Field label={label} error={error?.fields[key]} className={className}>{(field) => <input {...field} {...props} className="input" value={form[key]} onChange={set(key)} />}</Field>
    );
    const select = (key, label, options) => (
        <Field label={label} error={error?.fields[key]}>{(field) => <select {...field} className="input" value={form[key]} onChange={set(key)}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>}</Field>
    );
    return (
        <Modal title={product ? "Edit product" : "Add product"} onClose={onClose} wide>
            <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
                {error && <p role="alert" className="rounded-lg bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark sm:col-span-2">{error.message}</p>}
                {input("name", "Name", {}, "sm:col-span-2")}
                <Field label="Description" error={error?.fields.description} className="sm:col-span-2">{(field) => <textarea {...field} rows={3} className="input py-2" value={form.description} onChange={set("description")} />}</Field>
                <div className="sm:col-span-2"><ImageField value={form.image} onChange={set("image")} error={error?.fields.image} /></div>
                {select("category", "Category", [["", "Select a category"], ...categories.map((item) => [item._id, item.name])])}
                {select("unit", "Unit", units.map((item) => [item, item]))}
                {input("price", "Price (₹)", { type: "number", min: 0, step: "0.01" })}
                {input("mrp", "Original price (₹, optional)", { type: "number", min: 0, step: "0.01" })}
                {input("stockQty", "Stock quantity", { type: "number", min: 0, step: 1 })}
                {select("status", "Status", [["Active", "Active"], ["Inactive", "Inactive"]])}
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-sea" checked={form.isFeatured} onChange={set("isFeatured")} />Show in featured products</label>
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" className="size-4 accent-sea" checked={form.isFreshCatch} onChange={set("isFreshCatch")} />Show in fresh catch</label>
                <div className="flex justify-end gap-3 sm:col-span-2">
                    <button type="button" className="btn-outline" onClick={onClose}>Go back</button>
                    <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save product"}</button>
                </div>
            </form>
        </Modal>
    );
};

export const Products = () => {
    useTitle("Products");
    const toast = useToast();
    // The dashboard opens this page with ?stock=low.
    const [params] = useSearchParams();
    const [filter, setFilter] = useState({ searchVal: "", category: "", status: "", lowStock: params.get("stock") === "low", page: 1 });
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);
    const change = useCallback((data) => setFilter((old) => ({ ...old, page: 1, ...data })), []);
    const search = useCallback((searchVal) => setFilter((old) => (old.searchVal === searchVal ? old : { ...old, searchVal, page: 1 })), []);
    const { data: categories } = useApi("shop/adminCategory/list");
    const request = useApi("shop/adminProduct/search", { ...Object.fromEntries(Object.entries(filter).filter(([, value]) => value)), perPage: 10 });

    // Always edit the latest version, the list may be old.
    const edit = async (item) => {
        try {
            setEditing((await api("shop/adminProduct/getById", { proId: item._id })).rslt);
        } catch (error) {
            toast(error.message, "error");
            request.reload();
        }
    };
    const remove = async () => {
        setBusy(true);
        try {
            toast((await api("shop/adminProduct/delete", { proId: deleting._id })).msg);
            request.reload();
        } catch (error) {
            toast(error.message, "error");
        }
        setBusy(false);
        setDeleting(null);
    };
    return (
        <>
            <PageHead title="Products"><button className="btn-primary" disabled={!categories} onClick={() => setEditing("new")}><Plus className="size-4" />Add product</button></PageHead>
            <div className="mb-4 flex flex-wrap gap-3">
                <SearchInput placeholder="Search products" onSearch={search} />
                <FilterSelect label="Category" value={filter.category} options={(categories || []).map((item) => [item._id, item.name])} onChange={(category) => change({ category })} />
                <FilterSelect label="Status" value={filter.status} options={["Active", "Inactive"]} onChange={(status) => change({ status })} />
                <FilterSelect label="Stock" value={filter.lowStock ? "low" : ""} options={[["low", "Low or sold out"]]} onChange={(value) => change({ lowStock: value === "low" })} />
            </div>
            <DataTable request={request} columns={["Product", "Category", "Price", "Stock", "Status", "Actions"]} emptyTitle="No products found" emptyText="Change the filters or add a product." onPage={(page) => change({ page })}
                renderRow={(item) => (
                    <tr key={item._id}>
                        <td><div className="flex min-w-48 items-center gap-3"><img src={imageUrl(item.image)} alt="" className="size-11 rounded-md bg-foam object-cover" /><span className="font-medium">{item.name}</span></div></td>
                        <td className="whitespace-nowrap">{item.category?.name}</td>
                        <td className="whitespace-nowrap">{money(item.price)} <span className="text-ink-soft">{perUnit(item.unit)}</span></td>
                        <td className={item.stockQty <= 5 ? "font-semibold text-coral" : ""}>{item.stockQty}</td>
                        <td><Badge>{item.status}</Badge></td>
                        <td><div className="flex">
                            <button className="grid size-11 place-items-center rounded-lg hover:bg-foam" aria-label={`Edit ${item.name}`} onClick={() => edit(item)}><Pencil className="size-4" /></button>
                            <button className="grid size-11 place-items-center rounded-lg text-coral hover:bg-foam" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}><Trash2 className="size-4" /></button>
                        </div></td>
                    </tr>
                )} />
            {editing && <ProductForm product={editing === "new" ? null : editing} categories={categories || []} onClose={() => { setEditing(null); request.reload(); }} onSaved={() => { setEditing(null); request.reload(); }} />}
            {deleting && <ConfirmModal title="Delete product?" text={`${deleting.name} will be removed from the store. Past orders keep their details.`} action="Delete product" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
        </>
    );
};
