import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { imageUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useApi } from "../hooks/useApi";
import { money, perUnit } from "../utils/format";
import { Control, Price, ProductControl } from "./ProductCard";

export const FREE_ABOVE = 999;

export const Progress = ({ subTotal, freeAbove }) => {
    const left = freeAbove - subTotal;
    return (
        <div className="aq-free">
            <p>{subTotal > 0 && left <= 0 ? "You have free delivery on this order." : subTotal > 0 ? <>Add <b>{money(left)}</b> more for free delivery</> : <>Free delivery on orders of {money(freeAbove)} or more</>}</p>
            <div role="progressbar" aria-label="Progress to free delivery" aria-valuemin={0} aria-valuemax={freeAbove} aria-valuenow={Math.min(subTotal, freeAbove)}><span style={{ width: `${Math.min(100, (subTotal / freeAbove) * 100)}%` }} /></div>
        </div>
    );
};

const EmptyBasket = () => {
    const { user, isAdmin } = useAuth();
    const { data } = useApi("shop/product/search", { maxPrice: 299, inStock: true, sortBy: "priceLow", perPage: 3 });
    const budget = data?.data || [];
    return (
        <>
            <div className="aq-empty">
                <p className="aq-empty-title">Nothing in here yet</p>
                {!user && <><p>You need to login before you can add items. After that, tap the plus on any picture.</p><p className="aq-empty-go"><Link to="/login" className="aq-btn">Login</Link><Link to="/register" className="aq-text-link">Create an account</Link></p></>}
                {user && !isAdmin && <p>Tap the plus on any picture and it lands here.</p>}
                {isAdmin && <p>You are logged in as an admin. Use a customer account to shop.</p>}
            </div>
            {budget.length > 0 && (
                <div className="aq-start">
                    <h3>Start with these, {money(299)} or less</h3>
                    <ul>
                        {budget.map((product) => (
                            <li key={product._id}>
                                <img src={imageUrl(product.image)} alt="" />
                                <div><Link to={`/product/${product._id}`}>{product.name}</Link><Price product={product} /></div>
                                <ProductControl product={product} />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </>
    );
};

// The live basket beside the products. Narrow screens get BasketBar instead.
export const Basket = () => {
    const { user, isCustomer } = useAuth();
    const { cart, error, refresh } = useCart();
    const items = cart?.items || [];
    const freeAbove = cart?.freeDeliveryAbove || FREE_ABOVE;
    let body = <EmptyBasket />;
    if (user && isCustomer && !cart) {
        body = error
            ? <div className="aq-empty" role="alert"><p className="aq-empty-title">Your cart did not load</p><p>{error.message}</p><button type="button" className="aq-btn" onClick={refresh}>Try again</button></div>
            : <div className="aq-empty" role="status"><p>Loading your cart</p></div>;
    } else if (items.length) {
        body = (
            <ul className="aq-lines">
                {items.map((item) => (
                    <li key={item.productId}>
                        <img src={imageUrl(item.image)} alt="" />
                        <div>
                            <p className="aq-line-top"><Link to={`/product/${item.productId}`}>{item.name}</Link><b>{money(item.lineTotal)}</b></p>
                            <div className="aq-line-low"><span>{money(item.unitPrice)} {perUnit(item.unit)}</span><Control id={item.productId} name={item.name} qty={item.qty} stockQty={item.stockQty} /></div>
                            {item.issue && <p className="aq-none" role="alert">{item.issue}</p>}
                        </div>
                    </li>
                ))}
            </ul>
        );
    }
    return (
        <aside className="aq-basket" aria-labelledby="aq-basket-title">
            <div className="aq-basket-head"><h2 id="aq-basket-title">Your cart</h2>{items.length > 0 && <span>{cart.itemCount} {cart.itemCount === 1 ? "item" : "items"}</span>}</div>
            <Progress subTotal={cart?.subTotal || 0} freeAbove={freeAbove} />
            <div className="aq-basket-body">{body}</div>
            {items.length > 0 && (
                <div className="aq-basket-foot">
                    <p><span>Subtotal</span><b>{money(cart.subTotal)}</b></p>
                    {cart.canCheckout === false
                        ? <><p className="aq-none">Some items need a change before checkout.</p><Link to="/cart" className="aq-btn">Review cart</Link></>
                        : <Link to="/checkout" className="aq-btn">Checkout <ArrowRight size={20} /></Link>}
                </div>
            )}
        </aside>
    );
};

export const BasketBar = () => {
    const { cart } = useCart();
    if (!cart?.itemCount) return null;
    const left = (cart.freeDeliveryAbove || FREE_ABOVE) - cart.subTotal;
    return (
        <Link to="/cart" className="aq-bar">
            <span className="aq-bar-sum"><b>{cart.itemCount} {cart.itemCount === 1 ? "item" : "items"}, {money(cart.subTotal)}</b><small>{left > 0 ? `${money(left)} more for free delivery` : "Free delivery on this order"}</small></span>
            <span className="aq-bar-go">View cart <ArrowRight size={20} /></span>
        </Link>
    );
};
