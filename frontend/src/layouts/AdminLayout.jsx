import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { CreditCard, Fish, LayoutDashboard, LogOut, Package, Store, Tags } from "lucide-react";
import { BackButton } from "../components/BackButton";
import { Logo } from "../components/Logo";
import { UserInfo } from "../components/UserBadge";
import { useAuth } from "../context/AuthContext";

const links = [
    ["/admin", "Dashboard", LayoutDashboard],
    ["/admin/orders", "Orders", Package],
    ["/admin/products", "Products", Fish],
    ["/admin/categories", "Categories", Tags],
    ["/admin/payments", "Payments", CreditCard],
];

export const AdminLayout = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const menu = useRef(null);
    // On phones the menu scrolls sideways: keep the current page visible.
    useEffect(() => {
        const link = menu.current.querySelector("[aria-current]");
        if (link) menu.current.scrollLeft = link.offsetLeft - (menu.current.clientWidth - link.offsetWidth) / 2;
    }, [pathname]);
    const signOut = async () => {
        await logout().catch(() => {});
        navigate("/admin/login");
    };
    return (
        <div className="min-h-dvh bg-foam lg:grid lg:grid-cols-[15rem_1fr]">
            <aside className="bg-ink text-sm text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
                <div className="flex h-16 items-center justify-between px-5">
                    <Logo to="/admin" />
                    <div className="flex lg:hidden">
                        <Link to="/" className="grid size-11 place-items-center" aria-label="View store"><Store className="size-5" /></Link>
                        <button onClick={signOut} className="grid size-11 place-items-center" aria-label="Logout"><LogOut className="size-5" /></button>
                    </div>
                </div>
                <nav ref={menu} aria-label="Admin" className="relative flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
                    {links.map(([to, label, Icon]) => (
                        <NavLink key={to} to={to} end={to === "/admin"} className={({ isActive }) => `flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 font-medium ${isActive ? "bg-white text-ink" : "text-white/80 hover:bg-white/10"}`}><Icon className="size-4" />{label}</NavLink>
                    ))}
                </nav>
                <div className="mt-auto hidden border-t border-white/15 p-3 lg:block">
                    <UserInfo user={user} className="px-3 py-2" />
                    <Link to="/" className="flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-white/10"><Store className="size-4" />View store</Link>
                    <button onClick={signOut} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 hover:bg-white/10"><LogOut className="size-4" />Logout</button>
                </div>
            </aside>
            <main className="min-w-0 p-4 sm:p-8"><BackButton className="mb-4" /><Outlet /></main>
        </div>
    );
};
