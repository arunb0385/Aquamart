import { useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../../api/client";
import { PageHead } from "../../components/AdminParts";
import { Address, History, OrderItems, Totals } from "../../components/OrderParts";
import { Badge, ConfirmModal, EmptyState, ErrorState, Loading } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { useTitle } from "../../hooks/useTitle";
import { dateTime, money } from "../../utils/format";

export const AdminOrderDetails = () => {
    const { orderRef } = useParams();
    useTitle(orderRef);
    const toast = useToast();
    const { data: order, error, reload } = useApi("shop/adminOrder/getByRef", { orderRef });
    const [busy, setBusy] = useState(false);
    const [confirmCancel, setConfirmCancel] = useState(false);

    if (error?.status === 400 || error?.status === 404) return <EmptyState main title="Order not found" text="Check the order reference and try again." />;
    if (error) return <ErrorState error={error} onRetry={reload} />;
    if (!order) return <Loading />;

    const move = async (status) => {
        setBusy(true);
        try {
            toast((await api("shop/adminOrder/updateStatus", { orderRef, status })).msg);
        } catch (err) {
            toast(err.message, "error");
        }
        setConfirmCancel(false);
        setBusy(false);
        reload();
    };
    const { payment } = order;
    return (
        <>
            <PageHead title={order.orderRef}>
                <div className="flex flex-wrap items-center gap-3">
                    <Badge>{order.status}</Badge>
                    {order.nextStatus.map((status) => status === "Cancelled"
                        ? <button key={status} className="btn-outline" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel order</button>
                        : <button key={status} className="btn-primary order-last" disabled={busy} onClick={() => move(status)}>Mark as {status}</button>)}
                </div>
            </PageHead>
            {order.status === "Pending" && <p className="mb-4 rounded-lg bg-sand px-4 py-3 text-sm">Waiting for payment. The order is confirmed automatically once the payment is verified.</p>}
            <div className="grid items-start gap-4 xl:grid-cols-[1fr_22rem]">
                <section className="card p-5"><h2 className="text-lg">Items</h2><OrderItems items={order.items} /><div className="border-t border-line pt-4"><Totals {...order} /></div></section>
                <div className="grid gap-4">
                    <section className="card p-5"><h2 className="mb-2 text-lg">Customer</h2><p className="mb-3 break-all text-sm">{order.userId?.name}<br /><span className="text-ink-soft">{order.userId?.email}</span></p><Address address={order.address} /></section>
                    <section className="card p-5 text-sm">
                        <h2 className="mb-3 text-lg">Payment</h2>
                        <Badge>{order.refundRequired ? "Refund due" : order.paymentStatus}</Badge>
                        {payment ? (
                            <dl className="mt-3 grid gap-2 break-all">
                                <div><dt className="text-ink-soft">Amount</dt><dd>{money(payment.amount / 100)} through {payment.gateway}</dd></div>
                                <div><dt className="text-ink-soft">Gateway order</dt><dd>{payment.gatewayOrderId}</dd></div>
                                {payment.gatewayPaymentId && <div><dt className="text-ink-soft">Payment reference</dt><dd>{payment.gatewayPaymentId}</dd></div>}
                                {payment.paidDate && <div><dt className="text-ink-soft">Paid on</dt><dd>{dateTime(payment.paidDate)}</dd></div>}
                                {payment.attempts.length > 0 && <div><dt className="text-ink-soft">Tries</dt>{payment.attempts.map((item, index) => <dd key={index}>{item.status}{item.reason && `: ${item.reason}`}, {dateTime(item.at)}</dd>)}</div>}
                            </dl>
                        ) : <p className="mt-3 text-ink-soft">The customer has not started the payment.</p>}
                    </section>
                    <section className="card p-5"><h2 className="mb-3 text-lg">History</h2><History history={order.history} /></section>
                </div>
            </div>
            {confirmCancel && <ConfirmModal title="Cancel this order?" text={order.paymentStatus === "Paid" ? "Stock will be returned and the payment will be marked for refund. Send the refund from the Razorpay dashboard." : "Stock will be returned to the store."} action="Cancel order" busy={busy} onConfirm={() => move("Cancelled")} onClose={() => setConfirmCancel(false)} />}
        </>
    );
};
