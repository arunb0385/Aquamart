import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource/dm-serif-display/400.css";
import "./index.css";
import App from "./App";
import { ToastProvider } from "./context/ToastContext";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";

// The browser may bring back a frozen page with the Back button, even after a logout. Load it again, so no private data is shown.
window.addEventListener("pageshow", (event) => { if (event.persisted) window.location.reload(); });

// A picture that cannot be loaded is replaced by a neutral one.
document.addEventListener("error", (event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement && !image.src.endsWith("/images/no-photo.svg")) image.src = "/images/no-photo.svg";
}, true);

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <BrowserRouter>
            <ToastProvider>
                <AuthProvider>
                    <CartProvider>
                        <App />
                    </CartProvider>
                </AuthProvider>
            </ToastProvider>
        </BrowserRouter>
    </StrictMode>,
);
