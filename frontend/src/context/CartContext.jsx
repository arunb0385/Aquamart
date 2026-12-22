import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
    const { user, isCustomer } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    const [cart, setCart] = useState(null);
    const [error, setError] = useState(null);

    const refresh = useCallback(async () => {
        if (!isCustomer) {
            setCart(null);
            return;
        }
        try {
            setError(null);
            setCart((await api("shop/cart/get")).rslt);
        } catch (err) {
            setError(err);
        }
    }, [isCustomer]);

    useEffect(() => { refresh(); }, [refresh]);

    const change = useCallback(async (path, body, message) => {
        try {
            const { rslt } = await api(path, body);
            setCart(rslt);
            if (message) toast(message);
            return true;
        } catch (err) {
            toast(err.message, "error");
            return false;
        }
    }, [toast]);

    const add = useCallback((product, qty = 1) => {
        if (!user) {
            toast("Login to add items to your cart", "error");
            navigate("/login", { state: { from: location.pathname + location.search } });
            return false;
        }
        if (!isCustomer) {
            toast("Use a customer account to shop", "error");
            return false;
        }
        return change("shop/cart/add", { productId: product._id, qty }, `${product.name} added to cart`);
    }, [user, isCustomer, change, toast, navigate, location]);

    const value = useMemo(() => ({
        cart,
        error,
        refresh,
        add,
        update: (productId, qty) => change("shop/cart/update", { productId, qty }),
        remove: (productId) => change("shop/cart/remove", { productId }),
        qtyOf: (productId) => cart?.items.find((item) => item.productId === productId)?.qty || 0,
    }), [cart, error, refresh, add, change]);

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
