import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "../api/client";
import { useToast } from "../context/ToastContext";
import { withoutField } from "../utils/errors";
import { states } from "../utils/states";
import { Field, Modal } from "./ui";

export const labels = ["Home", "Work", "Other"];
export const emptyAddress = (user) => ({ fullName: user.name, mobileNo: user.mobileNo, line1: "", line2: "", city: "", state: "", pincode: "" });

// Keeps only the fields the API accepts.
const toBody = ({ label, fullName, mobileNo, line1, line2, city, state, pincode }) => ({ label, fullName, mobileNo, line1, line2, city, state, pincode });

export const LabelChoice = ({ value, onChange }) => (
    <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Save as</legend>
        <div className="flex flex-wrap gap-2">
            {labels.map((label) => (
                <label key={label} className={`flex min-h-11 cursor-pointer items-center rounded-xl border px-4 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${value === label ? "border-teal bg-teal text-white" : "border-[#8fb0ad] bg-white hover:bg-foam"}`}>
                    <input type="radio" className="sr-only" checked={value === label} onChange={() => onChange(label)} />{label}
                </label>
            ))}
        </div>
    </fieldset>
);

// Pincode comes first: it fills in the city and state. Both can still be changed by hand.
export const AddressFields = ({ value, onChange, errors = {}, onEdit }) => {
    const [lookup, setLookup] = useState({ text: "", busy: false });
    const latest = useRef("");
    const filled = useRef({});
    const change = useRef(onChange);
    useEffect(() => { change.current = onChange; });

    const set = (key) => (event) => { onEdit(key); onChange((old) => ({ ...old, [key]: event.target.value })); };
    const setPincode = async (event) => {
        const pincode = event.target.value.replace(/\D/g, "").slice(0, 6);
        latest.current = pincode;
        onEdit("pincode");
        onChange((old) => ({ ...old, pincode }));
        if (pincode.length !== 6) {
            setLookup({ text: "", busy: false });
            return;
        }
        setLookup({ text: "Finding your city…", busy: true });
        let result;
        try {
            const { rslt } = await api("shop/address/getByPincode", { pincode });
            result = { text: `${rslt.city}${rslt.state && `, ${rslt.state}`}`, city: rslt.city, state: rslt.state };
        } catch (error) {
            result = { text: error.fields.pincode || error.message };
        }
        // Ignore the answer when the pincode was changed in the meantime.
        if (latest.current !== pincode) return;
        // An unknown pincode must not keep the city of the one before it. Text typed by hand stays.
        if (!result.city) {
            const { city, state } = filled.current;
            change.current((old) => ({ ...old, city: old.city === city ? "" : old.city, state: old.state === state ? "" : old.state }));
        }
        filled.current = { city: result.city, state: result.state };
        if (result.city) {
            change.current((old) => ({ ...old, city: result.city, state: result.state || old.state }));
            onEdit("city");
            if (result.state) onEdit("state");
        }
        setLookup({ text: result.text, busy: false });
    };
    const text = (key, label, props, className) => (
        <Field label={label} error={errors[key]} className={className}>{(field) => <input {...field} {...props} className="input" value={value[key]} onChange={set(key)} />}</Field>
    );

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            {text("fullName", "Full name", { autoComplete: "name", maxLength: 80 })}
            {text("mobileNo", "Mobile number", { autoComplete: "tel-national", inputMode: "numeric", maxLength: 10 })}
            <Field label="Pincode" error={errors.pincode} hint={lookup.text || "We fill in the city and state for you"}>
                {(field) => <input {...field} className="input" autoComplete="postal-code" inputMode="numeric" value={value.pincode} onChange={setPincode} aria-busy={lookup.busy} />}
            </Field>
            {text("city", "City or district", { autoComplete: "address-level2", maxLength: 80 })}
            <Field label="State" error={errors.state}>
                {(field) => <select {...field} className="input" autoComplete="address-level1" value={value.state} onChange={set("state")}><option value="">Select a state</option>{states.map((name) => <option key={name}>{name}</option>)}</select>}
            </Field>
            <div><p className="mb-1.5 text-sm font-medium">Country</p><p className="flex min-h-11 items-center text-ink-soft">India</p></div>
            {text("line1", "House number and street", { autoComplete: "address-line1", maxLength: 200 }, "sm:col-span-2")}
            {text("line2", "Area or landmark (optional)", { autoComplete: "address-line2", maxLength: 200 }, "sm:col-span-2")}
        </div>
    );
};

export const AddressText = ({ address }) => (
    <address className="not-italic text-ink-soft [overflow-wrap:anywhere]">
        <span className="font-semibold text-ink">{address.fullName}</span><br />
        {address.line1}{address.line2 && `, ${address.line2}`}<br />
        {address.city}, {address.state} {address.pincode}<br />
        {address.mobileNo}
    </address>
);

export const LabelBadge = ({ address }) => (
    <span className="flex flex-wrap items-center gap-2 font-bold">{address.label}{address.isDefault && <span className="rounded-md bg-foam px-2 py-0.5 text-[0.8125rem] font-semibold text-sea">Default</span>}</span>
);

// Add or edit one saved address.
export const AddressModal = ({ address, onClose, onSaved }) => {
    const toast = useToast();
    const [form, setForm] = useState(address);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const { msg, rslt } = await api("shop/address/addUpd", { ...(address._id && { proId: address._id }), ...toBody(form) });
            toast(msg);
            onSaved(rslt);
        } catch (err) {
            setError(err);
            setBusy(false);
        }
    };
    return (
        <Modal title={address._id ? "Edit address" : "Add a new address"} onClose={onClose} wide>
            <form onSubmit={submit} noValidate className="grid gap-4">
                {error && <p role="alert" className="rounded-xl bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark">{error.message}</p>}
                <AddressFields value={form} onChange={setForm} errors={error?.fields} onEdit={(key) => setError((old) => withoutField(old, key))} />
                <LabelChoice value={form.label} onChange={(label) => setForm((old) => ({ ...old, label }))} />
                <div className="flex justify-end gap-3"><button type="button" className="btn-outline" onClick={onClose}>Go back</button><button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save address"}</button></div>
            </form>
        </Modal>
    );
};

export const EditButton = ({ address, onClick }) => (
    <button type="button" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-sea hover:underline" onClick={onClick} aria-label={`Edit ${address.label} address, ${address.line1}`}><Pencil className="size-4" />Edit</button>
);
