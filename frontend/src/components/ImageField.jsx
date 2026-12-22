import { useState } from "react";
import { api, imageUrl } from "../api/client";
import { Field } from "./ui";

const readFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read this file"));
    reader.readAsDataURL(file);
});

// Upload a file or paste an image URL. Both end up as one text value.
export const ImageField = ({ value, onChange, error }) => {
    const [busy, setBusy] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const upload = async (event) => {
        const file = event.target.files[0];
        event.target.value = "";
        if (!file) return;
        setUploadError("");
        if (file.size > 2 * 1024 * 1024) {
            setUploadError("Image must be smaller than 2 MB");
            return;
        }
        setBusy(true);
        try {
            onChange((await api("shop/adminProduct/uploadImage", { file: await readFile(file) })).rslt.image);
        } catch (err) {
            setUploadError(err.fields?.file || err.message);
        }
        setBusy(false);
    };
    return (
        <div className="flex items-start gap-4">
            <div className="size-24 shrink-0 overflow-hidden rounded-lg bg-foam">{value && <img src={imageUrl(value)} alt="Preview" className="size-full object-cover" />}</div>
            <div className="min-w-0 flex-1">
                <Field label="Image URL" error={uploadError || error} hint="Paste a link or upload PNG, JPG or WebP up to 2 MB">{(props) => <input {...props} className="input" value={value} onChange={(event) => { setUploadError(""); onChange(event.target.value); }} />}</Field>
                <label className="btn-outline mt-2 cursor-pointer focus-within:outline-2 focus-within:outline-sea">{busy ? "Uploading…" : "Upload image"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={upload} /></label>
            </div>
        </div>
    );
};
