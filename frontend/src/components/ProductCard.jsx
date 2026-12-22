import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { imageUrl } from "../api/client";
import { useCart } from "../context/CartContext";
import { money, perUnit } from "../utils/format";

export const MAX_QTY = 20;

// Rounded down, so the store never promises more than the real saving.
export const offerPercent = ({ mrp, price }) => {
    // In paise, because 100 - 71 = 28.999… with decimals.
    const [usual, now] = [Math.round(mrp * 100), Math.round(price * 100)];
    return usual > now ? Math.floor(((usual - now) * 100) / usual) : 0;
};

// One less. When the stock has fallen below the cart, it goes straight to what is left.
export const lower = (qty, stockQty) => Math.min(qty - 1, stockQty || qty);

// One round button that opens into a quantity control.
export const Control = ({ id, name, qty, stockQty, onAdd }) => {
    const { update, remove } = useCart();
    const [busy, setBusy] = useState(false);
    const run = async (action) => { setBusy(true); await action(); setBusy(false); };
    if (!qty && stockQty === 0) return <span className="aq-sold">Sold out</span>;
    if (!qty) return <button type="button" className="aq-add" disabled={busy} onClick={() => run(onAdd)} aria-label={`Add ${name} to cart`}><Plus size={22} strokeWidth={2.75} /></button>;
    return (
        <div className="aq-step" role="group" aria-label={`Quantity of ${name}`}>
            <button type="button" disabled={busy} onClick={() => run(() => (qty > 1 ? update(id, lower(qty, stockQty)) : remove(id)))} aria-label={qty > 1 ? `One less ${name}` : `Remove ${name}`}><Minus size={18} strokeWidth={2.75} /></button>
            <span aria-live="polite">{qty}</span>
            <button type="button" disabled={busy || qty >= Math.min(stockQty, MAX_QTY)} onClick={() => run(() => update(id, qty + 1))} aria-label={`One more ${name}`}><Plus size={18} strokeWidth={2.75} /></button>
        </div>
    );
};

export const ProductControl = ({ product }) => {
    const { add, qtyOf } = useCart();
    return <Control id={product._id} name={product.name} qty={qtyOf(product._id)} stockQty={product.stockQty} onAdd={() => add(product)} />;
};

export const Stock = ({ qty }) => {
    if (qty === 0) return <span className="aq-none">Out of stock</span>;
    if (qty <= 5) return <span className="aq-low">Only {qty} left</span>;
    return <span className="aq-in">In stock</span>;
};

export const Price = ({ product }) => (
    <p className="aq-price">
        <b>{money(product.price)}</b> <span>{perUnit(product.unit)}</span>
        {product.mrp > product.price && <> <s><span className="sr-only">Usual price </span>{money(product.mrp)}</s></>}
    </p>
);

export const Card = ({ product, about }) => {
    const percent = offerPercent(product);
    return (
        <article className={`aq-card${product.stockQty === 0 ? " aq-card-out" : ""}`}>
            <div className="aq-pic">
                <img src={imageUrl(product.image)} alt="" loading="lazy" />
                {percent > 0 && <span className="aq-off">{percent}% off</span>}
            </div>
            <div className="aq-info">
                <h3><Link to={`/product/${product._id}`}>{product.name}</Link></h3>
                <p className="aq-meta"><span>{product.category?.name}</span><Stock qty={product.stockQty} /></p>
                {about && <p className="aq-about">{product.description}</p>}
                <Price product={product} />
            </div>
            <div className="aq-ctl"><ProductControl product={product} /></div>
        </article>
    );
};

export const Items = ({ products, className, about }) => (
    <ul className={className}>{products.map((product) => <li key={product._id}><Card product={product} about={about} /></li>)}</ul>
);

export const SeeAll = ({ to, label }) => <Link to={to} className="aq-all">See all<span className="sr-only"> {label}</span> <ArrowRight size={18} /></Link>;
