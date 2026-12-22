import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

// Where to go when there is no earlier page, for example when a link was opened in a new tab.
const parentOf = (pathname) => {
    if (/^\/admin\/orders\/./.test(pathname)) return "/admin/orders";
    if (pathname.startsWith("/admin")) return "/admin";
    if (/^\/orders\/./.test(pathname)) return "/orders";
    if (pathname.startsWith("/product/")) return "/shop";
    if (pathname === "/checkout") return "/cart";
    return "/";
};

// Goes to the page the visitor came from. The home page and the dashboard are the starting points, so they have none.
export const BackButton = ({ className = "" }) => {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    if (pathname === "/" || /^\/admin\/?$/.test(pathname)) return null;
    // React Router counts the pages opened inside this site. 0 is the first one.
    const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(parentOf(pathname), { replace: true }));
    return (
        <div className={className}>
            <button type="button" onClick={goBack} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-[0.9375rem] font-semibold text-ink hover:border-teal hover:text-sea"><ArrowLeft className="size-4" />Back</button>
        </div>
    );
};
