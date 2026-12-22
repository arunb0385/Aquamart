import { Fragment, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ShoppingBasket, Truck } from "lucide-react";
import { imageUrl } from "../api/client";
import { Basket } from "../components/Basket";
import { MAX_QTY, offerPercent, SeeAll, Stock } from "../components/ProductCard";
import { ProductRow } from "../components/ProductRow";
import { EmptyState, ErrorState, Loading, QtyStepper } from "../components/ui";
import { useCart } from "../context/CartContext";
import { useApi } from "../hooks/useApi";
import { useTitle } from "../hooks/useTitle";
import { money, perUnit } from "../utils/format";

// The same category first, then featured products from the other aisles.
const Related = ({ product }) => {
    const similar = useApi("shop/product/search", { category: product.category._id, perPage: 12 }).data?.data || [];
    const featured = useApi("shop/product/search", { isFeatured: true, perPage: 12 }).data?.data || [];
    const products = [...similar, ...featured.filter((item) => item.category._id !== product.category._id)].filter((item) => item._id !== product._id);
    return products.length > 0 && <ProductRow id="aq-similar" title="You may also like" link={<SeeAll to={`/shop?category=${product.category._id}`} label={product.category.name} />} products={products} />;
};

const Details = ({ product }) => {
    const { add, update, qtyOf } = useCart();
    const navigate = useNavigate();
    const [qty, setQty] = useState(1);
    const [busy, setBusy] = useState(false);
    const { category, price, mrp, unit, stockQty } = product;
    const percent = offerPercent(product);
    const inCart = qtyOf(product._id);

    const buy = async (goToCheckout) => {
        setBusy(true);
        // "Buy now" does not add twice: an item in the cart is raised to the chosen number, never lowered.
        let isReady = true;
        if (!goToCheckout || inCart === 0) isReady = await add(product, qty);
        else if (qty > inCart) isReady = await update(product._id, qty);
        setBusy(false);
        if (isReady && goToCheckout) navigate("/checkout");
    };
    const buttons = (
        <>
            <button className="btn-outline min-h-12 flex-1 !border-2 !border-coral !text-coral-dark" disabled={busy} onClick={() => buy(false)}><ShoppingBasket className="size-5" />Add to cart</button>
            <button className="btn-primary min-h-12 flex-1" disabled={busy} onClick={() => buy(true)}>Buy now</button>
        </>
    );

    return (
        <>
            <article>
                <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-x-2 text-[0.9375rem] text-ink-soft">
                    {[["/", "Home"], ["/shop", "Shop"], [`/shop?category=${category._id}`, category.name]].map(([to, label]) => (
                        <Fragment key={to}><Link to={to} className="inline-flex min-h-11 items-center font-semibold text-sea hover:underline">{label}</Link><span aria-hidden="true">/</span></Fragment>
                    ))}
                    <span aria-current="page">{product.name}</span>
                </nav>
                <div className="grid items-start gap-6 md:grid-cols-2 md:gap-8">
                    <div className="relative overflow-hidden rounded-[2rem] bg-foam">
                        <img src={imageUrl(product.image)} alt={product.name} className="aspect-[5/4] w-full" />
                        {percent > 0 && <span className="absolute left-4 top-4 rounded-xl bg-white px-3 py-1 font-bold text-coral-dark">{percent}% off</span>}
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-4xl [overflow-wrap:anywhere] lg:text-5xl">{product.name}</h1>
                        <p className="mt-2 flex flex-wrap gap-x-3 text-ink-soft"><span>{category.name}</span><Stock qty={stockQty} />{product.isFreshCatch && <span>Fresh catch</span>}</p>
                        <p className="mt-4 flex flex-wrap items-baseline gap-x-2 tabular-nums">
                            <b className="text-4xl">{money(price)}</b><span className="text-ink-soft">{perUnit(unit)}</span>
                            {mrp > price && <s className="text-ink-soft"><span className="sr-only">Usual price </span>{money(mrp)}</s>}
                        </p>
                        {percent > 0 && <p className="mt-1 font-semibold text-coral-dark">You save {money(mrp - price)} ({percent}%)</p>}
                        <p className="mt-4 max-w-prose text-[1.0625rem] leading-relaxed text-ink-soft">{product.description}</p>
                        {stockQty === 0 ? <p className="mt-6 rounded-2xl bg-foam p-4">This item is sold out. Try something similar below.</p> : (
                            <>
                                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-foam p-3 pl-4">
                                    <p>Total <b className="ml-1 text-xl tabular-nums">{money(price * qty)}</b></p>
                                    <QtyStepper qty={qty} max={Math.min(stockQty, MAX_QTY)} onChange={setQty} label={product.name} />
                                </div>
                                <div className="mt-4 hidden flex-wrap gap-3 md:flex">{buttons}</div>
                                {inCart > 0 && <p className="mt-3">{inCart} already in your cart. <Link to="/cart" className="font-semibold text-sea underline">View cart</Link></p>}
                            </>
                        )}
                        <p className="mt-5 flex gap-2.5 text-[0.9375rem] text-ink-soft"><Truck className="size-5 shrink-0 text-sea" />Free delivery on orders of ₹999 or more, otherwise a flat ₹49.</p>
                    </div>
                </div>
            </article>
            <Related product={product} />
            {stockQty > 0 && <div className="sticky bottom-0 z-20 -mx-4 -mb-10 flex gap-3 border-t border-line bg-white p-3 md:hidden">{buttons}</div>}
        </>
    );
};

export const ProductDetails = () => {
    const { id } = useParams();
    const { data, loading, error, reload } = useApi("shop/product/getById", { proId: id });
    const isMissing = error?.status === 404 || error?.status === 400;
    useTitle(data?.name || (isMissing ? "Product not found" : "Product"));
    return (
        <div className="aq-shell aq-shell-product">
            <div className="aq-main">
                {loading && <Loading />}
                {isMissing && <EmptyState main title="Product not found" text="It may have been removed from the store."><Link to="/shop" className="btn-dark mt-2">Browse products</Link></EmptyState>}
                {error && !isMissing && <ErrorState error={error} onRetry={reload} />}
                {!loading && data && <Details key={data._id} product={data} />}
            </div>
            <Basket />
        </div>
    );
};
