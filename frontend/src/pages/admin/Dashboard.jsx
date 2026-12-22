import { Link } from "react-router-dom";
import { PageHead } from "../../components/AdminParts";
import { LowStock } from "../../components/LowStock";
import { Badge, ErrorState, Loading } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useTitle } from "../../hooks/useTitle";
import { date, money } from "../../utils/format";

export const Dashboard = () => {
    useTitle("Dashboard");
    const { data, error, reload } = useApi("shop/adminDashboard/summary");
    if (error) return <ErrorState error={error} onRetry={reload} />;
    // The page stays on screen while it refreshes after a change.
    if (!data) return <Loading />;

    const cards = [
        ["Revenue", money(data.revenue), `${data.paidOrders} paid orders`, "/admin/payments"],
        ["Orders", data.totalOrders, `${data.ordersByStatus.find((item) => item.status === "Confirmed").total} ready to process`, "/admin/orders"],
        ["Products", data.products, `${data.activeProducts} active`, "/admin/products"],
        ["Customers", data.customers, "registered"],
    ];
    return (
        <>
            <PageHead title="Dashboard" />
            {data.refunds > 0 && <p className="mb-4 rounded-lg bg-[#fbe3dc] px-4 py-3 text-sm">{data.refunds} payment(s) need a refund. <Link to="/admin/payments?status=refund" className="font-semibold underline">Review payments</Link></p>}
            <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {cards.map(([label, value, note, to]) => (
                    <div key={label} className="card relative p-4 sm:p-5">
                        <dt className="text-sm text-ink-soft">{to ? <Link to={to} className="after:absolute after:inset-0">{label}</Link> : label}</dt>
                        <dd className="mt-1 break-words text-lg font-bold tabular-nums sm:text-3xl">{value}</dd>
                        <dd className="mt-1 text-sm text-ink-soft">{note}</dd>
                    </div>
                ))}
            </dl>
            <section className="card mt-4 p-5">
                <h2 className="mb-4 text-lg">Orders by status</h2>
                <ul className="grid grid-cols-3 gap-4 sm:grid-cols-6">
                    {data.ordersByStatus.map(({ status, total }) => <li key={status}><p className="text-xl font-bold tabular-nums">{total}</p><p className="text-sm text-ink-soft">{status}</p></li>)}
                </ul>
            </section>
            <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
                <section className="card p-5">
                    <h2 className="mb-2 text-lg">Recent orders</h2>
                    {data.recentOrders.length ? (
                        <ul className="divide-y divide-line text-sm">
                            {data.recentOrders.map((order) => (
                                <li key={order._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                                    <div><Link to={`/admin/orders/${order.orderRef}`} className="font-semibold text-sea hover:underline">{order.orderRef}</Link><p className="text-ink-soft">{order.address.fullName}, {date(order.createdDate)}</p></div>
                                    <div className="flex items-center gap-3"><Badge>{order.status}</Badge><span className="font-semibold">{money(order.grandTotal)}</span></div>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="py-6 text-sm text-ink-soft">No orders yet. New orders will show up here.</p>}
                </section>
                <LowStock products={data.lowStock} total={data.lowStockTotal} onChange={reload} />
            </div>
        </>
    );
};
