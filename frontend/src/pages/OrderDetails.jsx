import { useEffect, useRef, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { Address, History, OrderItems, Totals } from "../components/OrderParts";
import { Badge, ConfirmModal, EmptyState, ErrorState, Loading } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { useApi } from "../hooks/useApi";
import { reportOutcome, usePayment } from "../hooks/usePayment";
import { useTitle } from "../hooks/useTitle";
import { dateTime, money } from "../utils/format";

const messages = {
    Paid: ["bg-[#ddf1e2]", "Payment successful. Your order is confirmed."],
    Failed: ["bg-[#fbe3dc]", "The payment failed. Your items are still reserved, so you can try again."],
    Cancelled: ["bg-sand", "You closed the payment. Your items are still reserved, so you can pay now."],
    Unverified: ["bg-sand", "We could not confirm the payment yet. If money was taken, refresh this page in a minute before you pay again."],
    Refund: ["bg-sand", "We received your payment after this order was cancelled. A refund is due."],
};

// A message from checkout stays in the browser history. After a reload it is shown only if it is still true.
const isStillTrue = (outcome, order) => {
    if (outcome === "Paid") return order.paymentStatus === "Paid" && !order.refundRequired;
    if (outcome === "Refund") return order.refundRequired;
    return order.status === "Pending" && new Date(order.expiresAt) > new Date();
};

const Details = ({ order, reload }) => {
    const toast = useToast();
    const { state } = useLocation();
    const { pay, mockWindow } = usePayment();
    const [outcome, setOutcome] = useState(() => (state?.outcome && isStillTrue(state.outcome, order) ? state.outcome : null));
    const [busy, setBusy] = useState(false);
    const [confirmCancel, setConfirmCancel] = useState(false);
    // Set when the customer comes back from the bank page. The message follows the saved order, never the address alone.
    const [params, setParams] = useSearchParams();
    const isHandled = useRef(false);
    useEffect(() => {
        const result = params.get("payment");
        if (!result || isHandled.current) return;
        isHandled.current = true;
        const finish = async () => {
            if (order.paymentStatus === "Paid") setOutcome(order.refundRequired ? "Refund" : "Paid");
            else if (result === "Failed") {
                await reportOutcome(order.orderRef, "Failed", params.get("reason") || "", params.get("paymentId"));
                setOutcome("Failed");
                reload();
            } else setOutcome("Unverified");
            setParams({}, { replace: true });
        };
        finish();
    }, [params, setParams, order, reload]);
    // Paid at the bank, but the browser never came back here: ask Razorpay once.
    const isChecked = useRef(false);
    useEffect(() => {
        if (isChecked.current || order.status !== "Pending" || !order.payment || params.get("payment")) return;
        isChecked.current = true;
        api("shop/payment/check", { orderRef: order.orderRef }).then(({ rslt }) => {
            if (!rslt.isPaid) return;
            setOutcome("Paid");
            reload();
        }).catch(() => {}); // Only an extra check, the page works without it.
    }, [order, params, reload]);
    const canPay = order.status === "Pending" && order.paymentStatus !== "Paid" && new Date(order.expiresAt) > new Date();

    const payNow = async () => {
        setBusy(true);
        setOutcome(null);
        try {
            const result = await pay(order.orderRef);
            // The time can run out while the payment window is open.
            setOutcome(result === "Cancelled" && !isStillTrue(result, order) ? null : result);
        } catch (error) {
            setOutcome(error.message);
        }
        setBusy(false);
        reload();
    };
    const cancel = async () => {
        setBusy(true);
        try {
            await api("shop/order/cancel", { orderRef: order.orderRef });
            toast("Order cancelled");
        } catch (error) {
            toast(error.message, "error");
        }
        setOutcome(null);
        setConfirmCancel(false);
        setBusy(false);
        reload();
    };
    const [color, message] = messages[outcome] || ["bg-[#fbe3dc]", outcome];

    return (
        <>
            {outcome && <p role="status" className={`mb-6 rounded-lg px-4 py-3 font-medium ${color}`}>{message}</p>}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl">{order.orderRef}</h1>
                    <p className="mt-1 text-sm text-ink-soft">Placed on {dateTime(order.createdDate)}</p>
                </div>
                <Badge>{order.status}</Badge>
            </div>
            {canPay && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-sand p-5">
                    <p>Pay before <strong>{dateTime(order.expiresAt)}</strong> to keep your items.</p>
                    <div className="flex flex-wrap gap-3">
                        <button className="btn-outline" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel order</button>
                        <button className="btn-primary" disabled={busy} onClick={payNow}>{busy ? "Please wait…" : `Pay ${money(order.grandTotal)}`}</button>
                    </div>
                </div>
            )}
            {order.status === "Pending" && !canPay && <p className="mt-6 rounded-3xl bg-sand p-5">The time to pay is over, so this order is being cancelled. Please place a new order.</p>}
            <div className="mt-8 grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_18rem]">
                <section>
                    <h2 className="text-2xl">Items</h2>
                    <OrderItems items={order.items} />
                    <div className="border-t border-line pt-4"><Totals {...order} /></div>
                </section>
                <div className="grid gap-8">
                    <section><h2 className="mb-2 text-xl">Deliver to</h2><Address address={order.address} /></section>
                    <section>
                        <h2 className="mb-2 text-xl">Payment</h2>
                        <Badge>{order.refundRequired ? "Refund due" : order.paymentStatus}</Badge>
                        {order.payment?.gatewayPaymentId && <p className="mt-2 break-all text-sm text-ink-soft">Reference: {order.payment.gatewayPaymentId}</p>}
                    </section>
                    <section><h2 className="mb-3 text-xl">Progress</h2><History history={order.history} /></section>
                </div>
            </div>
            {confirmCancel && <ConfirmModal title="Cancel this order?" text="Your reserved items will be released." action="Cancel order" busy={busy} onConfirm={cancel} onClose={() => setConfirmCancel(false)} />}
            {mockWindow}
        </>
    );
};

export const OrderDetails = () => {
    const { orderRef } = useParams();
    useTitle(orderRef);
    const { data, error, reload } = useApi("shop/order/getByRef", { orderRef });
    const isMissing = error?.status === 404 || error?.status === 400;
    return (
        <div className="container-page !max-w-5xl py-8 sm:py-10">
            {!data && !error && <Loading />}
            {isMissing && <EmptyState main title="Order not found" text="Check the order reference and try again." />}
            {error && !isMissing && <ErrorState error={error} onRetry={reload} />}
            {data && <Details order={data} reload={reload} />}
        </div>
    );
};
