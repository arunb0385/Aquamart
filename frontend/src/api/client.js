const baseUrl = import.meta.env.VITE_API_URL || "";
const tokenKey = "aquamart_token";

export const token = {
    key: tokenKey,
    get: () => localStorage.getItem(tokenKey),
    set: (value) => localStorage.setItem(tokenKey, value),
    clear: () => localStorage.removeItem(tokenKey),
    // Read from the token only to choose the right API. The server checks the token itself.
    role: () => {
        try {
            return JSON.parse(atob(token.get().split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role;
        } catch {
            return "";
        }
    },
};

export class ApiError extends Error {
    constructor(message, status, fields = {}) {
        super(message);
        this.status = status;
        // Field errors from the server, for example { email: "Enter a valid email" }
        this.fields = fields && !Array.isArray(fields) ? fields : {};
    }
}

// Every API is POST and answers { sts, msg, rslt, error }.
export const api = async (path, body = {}) => {
    const sentToken = token.get();
    let response;
    try {
        response = await fetch(`${baseUrl}/web/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(sentToken && { Authorization: `Bearer ${sentToken}` }) },
            body: JSON.stringify(body),
        });
    } catch {
        throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
    }
    const data = await response.json().catch(() => null);
    if (!data?.sts) {
        if (response.status === 401 && sentToken && sentToken === token.get()) {
            window.dispatchEvent(new CustomEvent("aquamart:logout", { detail: data?.msg }));
        }
        throw new ApiError(data?.msg || "Something went wrong. Please try again.", response.status, data?.error);
    }
    return data;
};

// Where Razorpay sends the browser after the bank page.
export const paymentReturnUrl = (orderRef) => `${baseUrl || window.location.origin}/web/shop/callback/razorpay?orderRef=${orderRef}${baseUrl ? "&site=other" : ""}`;

export const imageUrl = (path) => (path?.startsWith("/uploads/") ? `${baseUrl}${path}` : path);
