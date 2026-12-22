import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, imageUrl } from "../../api/client";
import { DataTable, PageHead } from "../../components/AdminParts";
import { ImageField } from "../../components/ImageField";
import { Badge, ConfirmModal, Field, Modal } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { useRecordForm } from "../../hooks/useRecordForm";
import { useTitle } from "../../hooks/useTitle";

const CategoryForm = ({ category, onClose, onSaved }) => {
    const { form, set, error, busy, save } = useRecordForm("shop/adminCategory/addUpd", category || { name: "", description: "", image: "", status: "Active" }, onSaved);
    const submit = (event) => {
        event.preventDefault();
        const { name, description, image, status } = form;
        save({ ...(category && { proId: category._id, editNo: category.editNo || 0 }), name, description, image, status });
    };
    return (
        <Modal title={category ? "Edit category" : "Add category"} onClose={onClose}>
            <form onSubmit={submit} noValidate className="grid gap-4">
                {error && <p role="alert" className="rounded-lg bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark">{error.message}</p>}
                <Field label="Name" error={error?.fields.name}>{(field) => <input {...field} className="input" value={form.name} onChange={set("name")} />}</Field>
                <Field label="Description (optional)" error={error?.fields.description}>{(field) => <textarea {...field} rows={2} className="input py-2" value={form.description} onChange={set("description")} />}</Field>
                <ImageField value={form.image} onChange={set("image")} error={error?.fields.image} />
                <Field label="Status" hint="An inactive category also hides its products">{(field) => <select {...field} className="input" value={form.status} onChange={set("status")}><option>Active</option><option>Inactive</option></select>}</Field>
                <div className="flex justify-end gap-3">
                    <button type="button" className="btn-outline" onClick={onClose}>Go back</button>
                    <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save category"}</button>
                </div>
            </form>
        </Modal>
    );
};

export const Categories = () => {
    useTitle("Categories");
    const toast = useToast();
    const request = useApi("shop/adminCategory/list");
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);

    // Always edit the latest version, the list may be old.
    const edit = async (item) => {
        try {
            setEditing((await api("shop/adminCategory/getById", { proId: item._id })).rslt);
        } catch (error) {
            toast(error.message, "error");
            request.reload();
        }
    };
    const remove = async () => {
        setBusy(true);
        try {
            toast((await api("shop/adminCategory/delete", { proId: deleting._id })).msg);
            request.reload();
        } catch (error) {
            toast(error.message, "error");
        }
        setBusy(false);
        setDeleting(null);
    };
    return (
        <>
            <PageHead title="Categories"><button className="btn-primary" onClick={() => setEditing("new")}><Plus className="size-4" />Add category</button></PageHead>
            <DataTable request={request} columns={["Category", "Description", "Products", "Status", "Actions"]} emptyTitle="No categories yet" emptyText="Add a category before you add products."
                renderRow={(item) => (
                    <tr key={item._id}>
                        <td><div className="flex items-center gap-3">{item.image ? <img src={imageUrl(item.image)} alt="" className="size-11 rounded-md bg-foam object-cover" /> : <span className="size-11 rounded-md bg-foam" />}<span className="whitespace-nowrap font-medium">{item.name}</span></div></td>
                        <td className="min-w-52 text-ink-soft">{item.description}</td>
                        <td>{item.productCount}</td>
                        <td><Badge>{item.status}</Badge></td>
                        <td><div className="flex">
                            <button className="grid size-11 place-items-center rounded-lg hover:bg-foam" aria-label={`Edit ${item.name}`} onClick={() => edit(item)}><Pencil className="size-4" /></button>
                            <button className="grid size-11 place-items-center rounded-lg text-coral hover:bg-foam" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}><Trash2 className="size-4" /></button>
                        </div></td>
                    </tr>
                )} />
            {editing && <CategoryForm category={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); request.reload(); }} />}
            {deleting && <ConfirmModal title="Delete category?" text={`${deleting.name} will be removed. This only works when it has no products.`} action="Delete category" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
        </>
    );
};
