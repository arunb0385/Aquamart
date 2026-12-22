import { useCallback, useState } from "react";
import { api, paymentReturnUrl } from "../api/client";
import { Modal } from "../components/ui";
import { money } from "../utils/format";

let scriptPromise;
const loadRazorpay = () => {
    scriptPromise ??= new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = resolve;
        script.onerror = () => {
            scriptPromise = undefined;
            script.remove();
            reject(new Error("Could not load Razorpay. Check your connection and try again."));
        };
        document.body.append(script);
    });
    return scriptPromise;
};

// Money may already be taken here, so try again when only the connection failed.
const verify = async (orderRef, payment) => {
    for (let attempt = 1; ; attempt++) {
        try {
            const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payment;
            return (await api("shop/payment/verify", { orderRef, razorpay_order_id, razorpay_payment_id, razorpay_signature })).rslt;
        } catch (error) {
            const canRetry = error.status === 0 || error.status >= 500;
            if (!canRetry || attempt === 3) throw error;
            await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        }
    }
};

export const reportOutcome = (orderRef, status, reason = "", gatewayPaymentId) =>
    api("shop/payment/reportOutcome", { orderRef, status, reason: reason.slice(0, 300), ...(gatewayPaymentId && { gatewayPaymentId }) }).catch(() => {});

// The bank page opens in this tab and not in a pop-up, because many browsers block pop-ups.
// After it, Razorpay sends the customer to our callback API, which verifies the payment and opens the order page.
// The promise only ends here when the customer closes the window without paying.
const openRazorpay = async (info) => {
    await loadRazorpay();
    return new Promise((resolve) => {
        const popup = new window.Razorpay({
            key: info.keyId,
            order_id: info.gatewayOrderId,
            amount: info.amount,
            currency: info.currency,
            name: "AquaMart",
            description: `Order ${info.orderRef}`,
            prefill: info.prefill,
            timeout: info.secondsLeft,
            theme: { color: "#00807b" },
            redirect: true,
            callback_url: paymentReturnUrl(info.orderRef),
            modal: {
                ondismiss: async () => {
                    await reportOutcome(info.orderRef, "Cancelled", "Payment window closed");
                    resolve("Cancelled");
                },
            },
        });
        popup.open();
    });
};

const MockCheckout = ({ info, onSelect }) => (
    <Modal title="Test payment" onClose={() => onSelect("Cancelled")}>
        <p className="rounded-lg bg-sand px-4 py-3 text-sm">This is a simulated payment window. No Razorpay account is used and no money moves.</p>
        <dl className="my-5 flex justify-between">
            <div><dt className="text-sm text-ink-soft">Order</dt><dd className="font-medium">{info.orderRef}</dd></div>
            <div className="text-right"><dt className="text-sm text-ink-soft">Amount</dt><dd className="text-xl font-bold tabular-nums">{money(info.amount / 100)}</dd></div>
        </dl>
        <div className="grid gap-2">
            <button className="btn-primary" onClick={() => onSelect("Paid")}>Simulate successful payment</button>
            <button className="btn-outline" onClick={() => onSelect("Failed")}>Simulate failed payment</button>
            <button className="btn-outline" onClick={() => onSelect("Cancelled")}>Cancel payment</button>
        </div>
    </Modal>
);

/*
 * const { pay, mockWindow } = usePayment();
 * const outcome = await pay(orderRef); // "Paid", "Failed", "Cancelled" or "Refund"
 * Render {mockWindow} somewhere on the page.
 */
export const usePayment = () => {
    const [mock, setMock] = useState(null);

    const pay = useCallback(async (orderRef) => {
        const { rslt: info } = await api("shop/payment/create", { orderRef });
        // Paid in an earlier try that never came back to the store.
        if (info.mode === "paid") return info.refundRequired ? "Refund" : "Paid";
        if (info.mode !== "mock") return openRazorpay(info);

        const choice = await new Promise((onSelect) => setMock({ info, onSelect }));
        setMock(null);
        if (choice !== "Paid") {
            await reportOutcome(orderRef, choice, choice === "Failed" ? "Simulated failure" : "Payment window closed");
            return choice;
        }
        const { rslt: payment } = await api("shop/payment/mockPay", { orderRef });
        const order = await verify(orderRef, payment);
        return order.refundRequired ? "Refund" : "Paid";
    }, []);

    return { pay, mockWindow: mock && <MockCheckout {...mock} /> };
};
