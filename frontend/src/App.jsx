import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { ScrollPosition } from "./components/ScrollPosition";
import { Loading } from "./components/ui";
import { StoreLayout } from "./layouts/StoreLayout";
import { Home } from "./pages/Home";
import { Shop } from "./pages/Shop";
import { ProductDetails } from "./pages/ProductDetails";
import { About } from "./pages/About";
import { Credits } from "./pages/Credits";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { Addresses } from "./pages/Addresses";
import { Cart } from "./pages/Cart";
import { Checkout } from "./pages/Checkout";
import { Orders } from "./pages/Orders";
import { OrderDetails } from "./pages/OrderDetails";
import { NotFound } from "./pages/NotFound";

// Admin pages are loaded only when an admin opens them.
const page = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const AdminLayout = page(() => import("./layouts/AdminLayout"), "AdminLayout");
const AdminLogin = page(() => import("./pages/admin/AdminLogin"), "AdminLogin");
const Dashboard = page(() => import("./pages/admin/Dashboard"), "Dashboard");
const Products = page(() => import("./pages/admin/Products"), "Products");
const Categories = page(() => import("./pages/admin/Categories"), "Categories");
const AdminOrders = page(() => import("./pages/admin/AdminOrders"), "AdminOrders");
const AdminOrderDetails = page(() => import("./pages/admin/AdminOrderDetails"), "AdminOrderDetails");
const Payments = page(() => import("./pages/admin/Payments"), "Payments");

// Hides pages in the browser. The real protection is on the server, for every API.
const RequireRole = ({ role }) => {
    const { user, loading } = useAuth();
    const location = useLocation();
    if (loading) return <Loading />;
    if (!user) return <Navigate to={role === "Admin" ? "/admin/login" : "/login"} replace state={{ from: location.pathname }} />;
    if (user.role !== role) return <Navigate to={user.role === "Admin" ? "/admin" : "/"} replace />;
    return <Outlet />;
};

export default function App() {
    return (
        <Suspense fallback={<Loading />}>
            <ScrollPosition />
            <Routes>
                <Route element={<StoreLayout />}>
                    <Route index element={<Home />} />
                    <Route path="shop" element={<Shop />} />
                    <Route path="product/:id" element={<ProductDetails />} />
                    <Route path="about" element={<About />} />
                    <Route path="credits" element={<Credits />} />
                    <Route path="login" element={<Login />} />
                    <Route path="register" element={<Register />} />
                    <Route element={<RequireRole role="Customer" />}>
                        <Route path="cart" element={<Cart />} />
                        <Route path="checkout" element={<Checkout />} />
                        <Route path="addresses" element={<Addresses />} />
                        <Route path="orders" element={<Orders />} />
                        <Route path="orders/:orderRef" element={<OrderDetails />} />
                    </Route>
                    <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="admin/login" element={<AdminLogin />} />
                <Route path="admin" element={<RequireRole role="Admin" />}>
                    <Route element={<AdminLayout />}>
                        <Route index element={<Dashboard />} />
                        <Route path="products" element={<Products />} />
                        <Route path="categories" element={<Categories />} />
                        <Route path="orders" element={<AdminOrders />} />
                        <Route path="orders/:orderRef" element={<AdminOrderDetails />} />
                        <Route path="payments" element={<Payments />} />
                        <Route path="*" element={<Navigate to="/admin" replace />} />
                    </Route>
                </Route>
            </Routes>
        </Suspense>
    );
}
