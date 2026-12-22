import { useId, useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle, Minus, Plus, X } from "lucide-react";

export const Loading = ({ label = "Loading" }) => (
    <div role="status" className="flex items-center justify-center gap-3 py-20 text-ink-soft">
        <LoaderCircle className="size-5 animate-spin" /> {label}…
    </div>
);

export const ErrorState = ({ error, onRetry }) => (
    <div role="alert" className="card flex flex-col items-center gap-4 px-6 py-14 text-center">
        <p className="font-medium">{error?.message || "Something went wrong."}</p>
        {onRetry && <button className="btn-outline" onClick={onRetry}>Try again</button>}
    </div>
);

// "main" is for pages without another heading.
export const EmptyState = ({ title, text, children, main }) => (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
        {main ? <h1 className="text-3xl">{title}</h1> : <h2 className="text-3xl">{title}</h2>}
        {text && <p className="max-w-md text-ink-soft">{text}</p>}
        {children}
    </div>
);

// Label, control and error message together. "children" receives the props for the control.
export const Field = ({ label, error, hint, className = "", children }) => {
    const id = useId();
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
            {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error || hint ? `${id}-note` : undefined })}
            {(error || hint) && <p id={`${id}-note`} className={`mt-1 text-sm ${error ? "text-coral" : "text-ink-soft"}`}>{error || hint}</p>}
        </div>
    );
};

const badgeStyle = {
    Pending: "bg-[#fdf1d3] text-[#7a5200]",
    Confirmed: "bg-tide text-sea-dark",
    Processing: "bg-[#e3eaf8] text-[#2c4a8a]",
    Shipped: "bg-[#e3eaf8] text-[#2c4a8a]",
    Delivered: "bg-[#ddf1e2] text-[#1d6b38]",
    Paid: "bg-[#ddf1e2] text-[#1d6b38]",
    Active: "bg-[#ddf1e2] text-[#1d6b38]",
    Failed: "bg-[#fbe3dc] text-coral-dark",
    Cancelled: "bg-[#fbe3dc] text-coral-dark",
    "Refund due": "bg-[#fbe3dc] text-coral-dark",
    Inactive: "bg-foam text-ink-soft",
};
export const Badge = ({ children }) => (
    <span className={`inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold ${badgeStyle[children] || "bg-foam text-ink-soft"}`}>{children}</span>
);

export const Pagination = ({ page, totPages, onChange }) => totPages > 1 && (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
        <button className="btn-outline px-3" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></button>
        <span>Page {page} of {totPages}</span>
        <button className="btn-outline px-3" disabled={page >= totPages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight className="size-4" /></button>
    </nav>
);

export const QtyStepper = ({ qty, max, onChange, disabled, label }) => (
    <div className="inline-flex items-center rounded-2xl border border-line bg-white" role="group" aria-label={`Quantity of ${label}`}>
        <button className="grid size-11 place-items-center disabled:opacity-35" disabled={disabled || qty <= 1} onClick={() => onChange(qty - 1)} aria-label="Decrease quantity"><Minus className="size-4" /></button>
        <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">{qty}</span>
        <button className="grid size-11 place-items-center disabled:opacity-35" disabled={disabled || qty >= max} onClick={() => onChange(qty + 1)} aria-label="Increase quantity"><Plus className="size-4" /></button>
    </div>
);

// Native dialog: keyboard focus stays inside and Escape closes it.
export const Modal = ({ title, onClose, children, wide }) => {
    const ref = useRef(null);
    // Layout effect: the dialog must close before it leaves the page, so focus goes back to the button that opened it.
    useLayoutEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        dialog.querySelector("[data-first]")?.focus();
        return () => dialog.close();
    }, []);
    return (
        <dialog ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}
            className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-3xl bg-white p-0 text-ink backdrop:bg-ink/60 ${wide ? "max-w-2xl" : "max-w-md"}`}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-5 py-3">
                <h2 className="text-2xl">{title}</h2>
                <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-lg hover:bg-foam" aria-label="Close"><X className="size-5" /></button>
            </div>
            <div className="p-5">{children}</div>
        </dialog>
    );
};

export const ConfirmModal = ({ title, text, action, busy, onConfirm, onClose }) => (
    <Modal title={title} onClose={onClose}>
        <p className="text-ink-soft">{text}</p>
        <div className="mt-6 flex justify-end gap-3">
            <button className="btn-outline" onClick={onClose}>Go back</button>
            <button className="btn-primary" disabled={busy} onClick={onConfirm}>{action}</button>
        </div>
    </Modal>
);
