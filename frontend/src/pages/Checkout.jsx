import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { AddressFields, AddressModal, AddressText, EditButton, emptyAddress, LabelBadge, LabelChoice } from "../components/AddressParts";
import { OrderItems, Totals } from "../components/OrderParts";
import { ErrorState, Loading } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useApi } from "../hooks/useApi";
import { usePayment } from "../hooks/usePayment";
import { useTitle } from "../hooks/useTitle";
import { withoutField } from "../utils/errors";
import { money, uuid } from "../utils/format";

const NEW = "new";
const row = (active) => `flex gap-3 rounded-2xl border-2 p-4 ${active ? "border-teal bg-foam" : "border-line"}`;

export const Checkout = () => {
    useTitle("Checkout");
    const { user } = useAuth();
    const { cart, error: cartError, refresh } = useCart();
    const { data, error: listError, reload } = useApi("shop/address/list");
    const { pay, mockWindow } = usePayment();
    const navigate = useNavigate();
    const toast = useToast();
    const [choice, setChoice] = useState("");
    const [address, setAddress] = useState(() => emptyAddress(user));
    const [save, setSave] = useState(true);
    const [label, setLabel] = useState("Home");
    const [editing, setEditing] = useState(null);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    // The same key is sent if the request is repeated, so only one order is created.
    const requestKey = useRef(uuid());
    // Prices and stock may have changed since the cart was loaded.
    useEffect(() => { refresh(); }, [refresh]);

    if (cartError && !cart) return <div className="container-page py-12"><ErrorState error={cartError} onRetry={refresh} /></div>;
    // A problem with saved addresses never blocks an order: the form is shown instead.
    if (!cart || (!data && !listError)) return <Loading />;
    if (!busy && !cart.canCheckout) return <Navigate to="/cart" replace />;

    const saved = data || [];
    // The first one is the default address, or the one used last.
    const selected = choice === NEW || saved.some((item) => item._id === choice) ? choice : saved[0]?._id || NEW;
    const fields = Object.fromEntries(Object.entries(error?.fields || {}).map(([key, text]) => [key.replace("address.", ""), text]));

    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        let order;
        try {
            const delivery = selected === NEW ? { address, ...(save && { saveAs: label }) } : { addressId: selected };
            ({ rslt: order } = await api("shop/order/create", { requestKey: requestKey.current, expectedTotal: cart.grandTotal, ...delivery }));
        } catch (err) {
            setError(err);
            if (err.status === 409) await refresh();
            if (err.status === 404) await reload();
            setBusy(false);
            return;
        }
        if (order.addressMsg) toast(`The address was not saved. ${order.addressMsg}`, "error");
        // From here the order exists. Whatever happens to the payment, continue on the order page.
        let outcome;
        try {
            outcome = await pay(order.orderRef);
        } catch (err) {
            outcome = err.message;
        }
        navigate(`/orders/${order.orderRef}`, { replace: true, state: { outcome } });
        refresh();
    };

    return (
        <div className="container-page !max-w-6xl py-8 sm:py-10">
            <h1 className="text-3xl sm:text-4xl">Checkout</h1>
            <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
                <form id="checkout" onSubmit={submit} noValidate>
                    <div className="flex flex-wrap items-center justify-between gap-x-4">
                        <h2 className="text-2xl">Deliver to</h2>
                        {saved.length > 0 && <Link to="/addresses" className="inline-flex min-h-11 items-center font-semibold text-sea hover:underline">Manage addresses</Link>}
                    </div>
                    {error && <p role="alert" className="mt-3 rounded-xl bg-[#fbe3dc] px-4 py-3 text-sm text-coral-dark">{error.message}</p>}
                    {saved.length > 0 && (
                        <div role="radiogroup" aria-label="Delivery address" className="mt-3 grid gap-3">
                            {saved.map((item) => (
                                <div key={item._id} className={row(selected === item._id)}>
                                    <label className="flex min-w-0 flex-1 cursor-pointer gap-3">
                                        <input type="radio" name="address" className="mt-1 size-[1.125rem] shrink-0 accent-teal" checked={selected === item._id} onChange={() => setChoice(item._id)} />
                                        <span className="min-w-0"><LabelBadge address={item} /><AddressText address={item} /></span>
                                    </label>
                                    <EditButton address={item} onClick={() => setEditing(item)} />
                                </div>
                            ))}
                            <label className={`${row(selected === NEW)} min-h-14 cursor-pointer items-center font-bold`}>
                                <input type="radio" name="address" className="size-[1.125rem] shrink-0 accent-teal" checked={selected === NEW} onChange={() => setChoice(NEW)} />Use a new address
                            </label>
                        </div>
                    )}
                    {selected === NEW && (
                        <div className="mt-5 grid gap-5">
                            <AddressFields value={address} onChange={setAddress} errors={fields} onEdit={(key) => setError((old) => withoutField(old, `address.${key}`))} />
                            <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-[1.125rem] shrink-0 accent-teal" checked={save} onChange={(event) => setSave(event.target.checked)} />Save this address for next time</label>
                            {save && <LabelChoice value={label} onChange={setLabel} />}
                        </div>
                    )}
                </form>
                <aside className="rounded-3xl bg-foam p-5 sm:p-6 lg:sticky lg:top-24" aria-label="Order summary">
                    <OrderItems items={cart.items} />
                    <div className="mt-4"><Totals {...cart} /></div>
                    <button form="checkout" className="btn-primary mt-5 w-full" disabled={busy}>{busy ? "Please wait…" : `Pay ${money(cart.grandTotal)}`}</button>
                </aside>
            </div>
            {editing && <AddressModal address={editing} onClose={() => setEditing(null)} onSaved={(item) => { setEditing(null); setChoice(item._id); reload(); }} />}
            {mockWindow}
        </div>
    );
};
