import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { imageUrl } from "../api/client";
import { Basket, FREE_ABOVE } from "../components/Basket";
import { BasketArt } from "../components/BasketArt";
import { Items, offerPercent, SeeAll } from "../components/ProductCard";
import { ProductRow } from "../components/ProductRow";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useHomeData } from "../hooks/useHomeData";
import { useTitle } from "../hooks/useTitle";
import { money } from "../utils/format";
import { calm } from "../utils/motion";

// The aisle sign takes the cells that the products leave empty, so every grid closes.
const sign = (count, columns) => (count % columns === 0 ? columns : columns - (count % columns));

const Aisle = ({ category, products }) => {
    const three = sign(products.length, 3);
    const four = sign(products.length, 4);
    return (
        <section id={`aq-${category._id}`} tabIndex={-1} className="aq-aisle" aria-labelledby={`aq-${category._id}-title`}>
            <div className="aq-grid" style={{ "--three": three, "--four": four }}>
                <div className={`aq-sign aq-t${three} aq-f${four}`}>
                    <div>
                        <h2 id={`aq-${category._id}-title`}>{category.name}</h2>
                        <p>{category.description}</p>
                        <SeeAll to={`/shop?category=${category._id}`} label={category.name} />
                    </div>
                    <img src={imageUrl(category.image || products[0].image)} alt="" loading="lazy" />
                </div>
                <Items products={products} className="aq-cells" />
            </div>
        </section>
    );
};

const Rail = ({ aisles }) => {
    const [active, setActive] = useState(aisles[0]?.id);
    const rail = useRef(null);
    const ids = aisles.map((item) => item.id).join(" ");

    useEffect(() => {
        const order = ids.split(" ");
        const seen = new Set();
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => (entry.isIntersecting ? seen.add(entry.target.id) : seen.delete(entry.target.id)));
            const first = order.find((id) => seen.has(id));
            if (first) setActive(first);
        }, { rootMargin: "-170px 0px -62% 0px" });
        order.forEach((id) => { const part = document.getElementById(id); if (part) observer.observe(part); });
        return () => observer.disconnect();
    }, [ids]);

    // Keeps the current aisle visible when the rail itself scrolls.
    useEffect(() => {
        const box = rail.current;
        const link = box?.querySelector("[aria-current]");
        if (link) box.scrollTo({ top: link.offsetTop - box.clientHeight / 2 + link.offsetHeight / 2, behavior: calm() ? "auto" : "smooth" });
    }, [active]);

    const jump = (event, id) => {
        const part = document.getElementById(id);
        if (!part) return;
        event.preventDefault();
        part.focus({ preventScroll: true });
        part.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });
    };

    return (
        <nav ref={rail} className="aq-rail" aria-label="Aisles">
            {aisles.map((item) => (
                <a key={item.id} href={`#${item.id}`} aria-current={active === item.id ? "true" : undefined} onClick={(event) => jump(event, item.id)}>
                    <img src={imageUrl(item.image)} alt="" /><span>{item.name}</span>
                </a>
            ))}
        </nav>
    );
};

const Skeleton = () => (
    <div className="aq-loading" role="status"><span className="sr-only">Loading products</span>
        <i className="aq-loading-head" />{[1, 2, 3, 4, 5, 6, 7, 8].map((key) => <i key={key} />)}
    </div>
);

export const Home = () => {
    useTitle("");
    const { loading, error, reload, shelves, deals, fresh, featured } = useHomeData();
    const { user } = useAuth();
    const { cart } = useCart();
    const aisles = [
        deals.length && { id: "aq-deals", name: "Deals", image: deals[0].image },
        fresh.length && { id: "aq-fresh", name: "Fresh catch", image: fresh[0].image },
        ...shelves.map(({ category, products }) => ({ id: `aq-${category._id}`, name: category.name, image: category.image || products[0].image })),
        featured.length && { id: "aq-featured", name: "Featured", image: featured[0].image },
    ].filter(Boolean);
    // Data from an earlier load stays on screen while it refreshes.
    const isReady = !error && shelves.length > 0;

    return (
        <div className="aq-home">
                <div className="aq-hero">
                    <div className="aq-hero-in">
                        <div className="aq-hero-text">
                            <h1>Fill your fish basket, aisle by aisle</h1>
                            <p>Free delivery on orders of {money(cart?.freeDeliveryAbove || FREE_ABOVE)} or more, otherwise a flat {money(49)}.</p>
                            <div className="aq-hero-go">
                                <Link to="/shop?offer=1" className="aq-btn aq-btn-light">Shop today’s deals</Link>
                                {!user && <Link to="/login" className="aq-hero-login">Login to start shopping</Link>}
                            </div>
                        </div>
                        <BasketArt />
                    </div>
                </div>
                <div className="aq-sheet">
                    <div className="aq-shell">
                        {isReady && <Rail aisles={aisles} />}
                        <div className={`aq-main${isReady ? "" : " aq-main-wide"}`}>
                            {error && <div className="aq-error" role="alert"><h2>The aisles did not load</h2><p>{error.message}</p><button type="button" className="aq-btn" onClick={reload}>Try again</button></div>}
                            {!error && !isReady && (loading ? <Skeleton /> : <div className="aq-error"><h2>The shelves are empty</h2><p>There are no products in the store right now.</p></div>)}
                            {isReady && (
                                <>
                                    {deals.length > 0 && <ProductRow id="aq-deals" title="Today’s deals" note={`Up to ${offerPercent(deals[0])}% off the usual price`} link={<SeeAll to="/shop?offer=1" label="deals" />} products={deals} />}
                                    {fresh.length > 0 && (
                                        <section id="aq-fresh" tabIndex={-1} className="aq-aisle" aria-labelledby="aq-fresh-title">
                                            <div className="aq-head"><h2 id="aq-fresh-title">Fresh catch</h2><p>Cleaned, cut to order and packed on ice</p><SeeAll to="/shop?fresh=1" label="fresh catch" /></div>
                                            <Items products={fresh} className="aq-list" />
                                        </section>
                                    )}
                                    {shelves.map((shelf) => <Aisle key={shelf.category._id} {...shelf} />)}
                                    {featured.length > 0 && (
                                        <section id="aq-featured" tabIndex={-1} className="aq-aisle aq-featured" aria-labelledby="aq-featured-title">
                                            <div className="aq-head"><h2 id="aq-featured-title">Featured products</h2><p>Our picks from across the store</p><SeeAll to="/shop" label="products" /></div>
                                            <Items products={featured} className="aq-large" about />
                                        </section>
                                    )}
                                </>
                            )}
                        </div>
                        <Basket />
                    </div>
                </div>
        </div>
    );
};
