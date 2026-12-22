import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, ShoppingBasket, X } from "lucide-react";
import { imageUrl } from "../api/client";
import { BackButton } from "../components/BackButton";
import { BasketBar } from "../components/Basket";
import { Logo } from "../components/Logo";
import { SearchBox } from "../components/SearchBox";
import { Avatar, UserInfo } from "../components/UserBadge";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useApi } from "../hooks/useApi";

const Drop = ({ label, name, className = "", children }) => {
    const [open, setOpen] = useState(false);
    const box = useRef(null);
    const button = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const away = (event) => { if (!box.current?.contains(event.target)) setOpen(false); };
        const escape = (event) => { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } };
        document.addEventListener("pointerdown", away);
        document.addEventListener("focusin", away);
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("pointerdown", away);
            document.removeEventListener("focusin", away);
            document.removeEventListener("keydown", escape);
        };
    }, [open]);
    return (
        <div ref={box} className={`aq-drop ${className}`}>
            <button ref={button} type="button" aria-expanded={open} aria-label={name} onClick={() => setOpen(!open)}>{label(open)}</button>
            {open && <div className="aq-drop-panel" onClick={(event) => event.target.closest("a, button") && setOpen(false)}>{children}</div>}
        </div>
    );
};

const CategoryLinks = ({ categories }) => (
    <ul className="aq-drop-cats">
        {categories.map((item) => (
            <li key={item._id}><Link to={`/shop?category=${item._id}`}><img src={imageUrl(item.image)} alt="" />{item.name}</Link></li>
        ))}
    </ul>
);

const Header = ({ categories }) => {
    const navigate = useNavigate();
    const { user, isAdmin, logout } = useAuth();
    const { cart } = useCart();
    const toast = useToast();
    const count = cart?.itemCount || 0;
    const signOut = async () => {
        // Home first, so the next person who logs in does not land on a private page of this one.
        navigate("/");
        await logout().then(() => toast("Logged out"), () => toast("Logged out on this device. The server could not be reached.", "error"));
    };
    const account = user ? (
        <>
            {isAdmin ? <Link to="/admin">Admin panel</Link> : <><Link to="/orders">My orders</Link><Link to="/addresses">My addresses</Link></>}
            <button type="button" onClick={signOut}>Logout</button>
        </>
    ) : <Link to="/login">Login</Link>;

    return (
        <header className="aq-header">
            <div className="aq-header-in">
                <div className="aq-logo"><Logo /></div>
                <nav className="aq-nav" aria-label="Main">
                    <NavLink to="/" end>Home</NavLink>
                    <NavLink to="/shop">Shop</NavLink>
                    <Drop label={() => <>Categories <ChevronDown size={16} /></>}><CategoryLinks categories={categories} /></Drop>
                    <NavLink to="/about">About and contact</NavLink>
                </nav>
                <SearchBox categories={categories} />
                <div className="aq-account">
                    {user ? (
                        <Drop className="aq-end" name={`Account of ${user.name}`} label={() => <><Avatar user={user} /><span className="max-w-32 truncate">{isAdmin ? "Admin" : user.name.trim().split(/\s+/)[0]}</span><ChevronDown size={16} /></>}>
                            <UserInfo user={user} className="mb-2 border-b border-line px-3 pb-3 pt-2" />
                            <nav className="aq-menu-links !m-0 !border-0 !p-0" aria-label="Account">{account}</nav>
                        </Drop>
                    ) : account}
                </div>
                <Link to="/cart" className="aq-cart" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
                    <ShoppingBasket size={22} /><span className="aq-cart-word">Cart</span>{count > 0 && <b>{count}</b>}
                </Link>
                <Drop name="Menu" className="aq-menu" label={(open) => (open ? <X size={24} /> : <Menu size={24} />)}>
                    {user && <UserInfo user={user} className="mb-2 border-b border-line px-3 pb-3 pt-2" />}
                    <nav className="aq-menu-links" aria-label="Menu">
                        <Link to="/">Home</Link><Link to="/shop">Shop</Link><Link to="/about">About and contact</Link>{account}
                    </nav>
                    <CategoryLinks categories={categories} />
                </Drop>
            </div>
        </header>
    );
};

const Footer = ({ categories }) => {
    const { user, isAdmin } = useAuth();
    return (
        <footer className="aq-footer">
            <div className="aq-footer-in">
                <div className="aq-footer-brand"><Logo /><p>Fish and seafood, cleaned, cut to order and packed on ice.</p></div>
                <nav aria-label="Shop links"><h2>Shop</h2><Link to="/shop">All products</Link><Link to="/shop?offer=1">Today&apos;s deals</Link><Link to="/shop?fresh=1">Fresh catch</Link></nav>
                <nav aria-label="Category links" className="aq-footer-cats"><h2>Aisles</h2><div>{categories.map((item) => <Link key={item._id} to={`/shop?category=${item._id}`}>{item.name}</Link>)}</div></nav>
                <nav aria-label="Help links"><h2>Help</h2><Link to="/orders">My orders</Link><Link to="/about">About us</Link><Link to="/about#contact">Contact</Link><Link to="/credits">Photo credits</Link>{isAdmin && <Link to="/admin">Admin panel</Link>}{!user && <><Link to="/login">Login</Link><Link to="/admin/login">Admin login</Link></>}</nav>
                <p className="aq-footer-note">AquaMart is a demo store built for a technical assessment.</p>
            </div>
        </footer>
    );
};

export const StoreLayout = () => {
    const { data } = useApi("shop/category/list");
    const { pathname } = useLocation();
    const categories = data || [];
    return (
        <div className="aq">
            <a href="#main" className="sr-only z-50 rounded-xl bg-white p-3 font-semibold focus:not-sr-only focus:absolute">Skip to content</a>
            <Header categories={categories} />
            <main id="main">
                {/* Login and register have a tinted page, the row above them matches it. */}
                <div className={/^\/(login|register)$/.test(pathname) ? "bg-foam" : ""}><BackButton className="container-page -mb-4 pt-4" /></div>
                <Outlet />
            </main>
            <Footer categories={categories} />
            {(pathname === "/" || pathname === "/shop") && <BasketBar />}
        </div>
    );
};
