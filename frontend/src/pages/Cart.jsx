import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { imageUrl } from "../api/client";
import { Progress } from "../components/Basket";
import { Totals } from "../components/OrderParts";
import { lower } from "../components/ProductCard";
import { EmptyState, ErrorState, Loading, QtyStepper } from "../components/ui";
import { useCart } from "../context/CartContext";
import { useTitle } from "../hooks/useTitle";
import { money, perUnit } from "../utils/format";

export const Cart = () => {
    useTitle("Cart");
    const { cart, error, refresh, update, remove } = useCart();
    const [busy, setBusy] = useState(false);
    // Prices and stock may have changed since the cart was loaded.
    useEffect(() => { refresh(); }, [refresh]);
    const run = async (action) => { setBusy(true); await action; setBusy(false); };

    if (error && !cart) return <div className="container-page py-12"><ErrorState error={error} onRetry={refresh} /></div>;
    if (!cart) return <Loading />;
    if (!cart.items.length) return <div className="container-page py-12"><EmptyState main title="Your cart is empty" text="Add some fish and come back to check out."><Link to="/shop" className="btn-primary mt-2">Shop fresh fish</Link></EmptyState></div>;

    return (
        <div className="container-page !max-w-6xl py-8 sm:py-10">
            <h1 className="text-3xl sm:text-4xl">Your cart</h1>
            <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <ul className="divide-y divide-line border-y border-line">
                    {cart.items.map((item) => (
                        <li key={item.productId} className="flex gap-4 py-5">
                            <img src={imageUrl(item.image)} alt="" className="size-20 shrink-0 rounded-2xl bg-foam object-cover sm:size-24" />
                            <div className="min-w-0 flex-1">
                                <div className="flex justify-between gap-3">
                                    <Link to={`/product/${item.productId}`} className="font-semibold hover:text-sea">{item.name}</Link>
                                    <p className="font-semibold">{money(item.lineTotal)}</p>
                                </div>
                                <p className="text-sm text-ink-soft">{money(item.unitPrice)} {perUnit(item.unit)}</p>
                                {item.issue && <p role="alert" className="mt-1 text-sm font-medium text-coral">{item.issue}</p>}
                                <div className="mt-3 flex items-center justify-between">
                                    <QtyStepper qty={item.qty} max={Math.min(item.stockQty, 20)} disabled={busy} label={item.name} onChange={(qty) => run(update(item.productId, qty < item.qty ? lower(item.qty, item.stockQty) : qty))} />
                                    <button className="grid size-11 place-items-center rounded-lg text-ink-soft hover:bg-foam hover:text-coral" disabled={busy} onClick={() => run(remove(item.productId))} aria-label={`Remove ${item.name}`}><Trash2 className="size-5" /></button>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
                <aside className="rounded-3xl bg-foam p-5 sm:p-6" aria-label="Order summary">
                    <div className="[&_.aq-free]:px-0"><Progress subTotal={cart.subTotal} freeAbove={cart.freeDeliveryAbove} /></div>
                    <Totals {...cart} />
                    {cart.canCheckout ? <Link to="/checkout" className="btn-primary mt-5 w-full">Checkout</Link> : <p className="mt-5 text-sm font-medium text-coral">Fix the items marked in your cart to continue.</p>}
                </aside>
            </div>
        </div>
    );
};
