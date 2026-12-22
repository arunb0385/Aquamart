import { Link, useSearchParams } from "react-router-dom";
import { Badge, EmptyState, ErrorState, Loading, Pagination } from "../components/ui";
import { useApi } from "../hooks/useApi";
import { useTitle } from "../hooks/useTitle";
import { date, money } from "../utils/format";

export const Orders = () => {
    useTitle("My orders");
    // In the address, so "Back" from an order returns to the same page.
    const [params, setParams] = useSearchParams();
    const page = Math.min(1000, Math.max(1, parseInt(params.get("page"), 10) || 1));
    const { data, loading, error, reload } = useApi("shop/order/history", { page, perPage: 10 });
    return (
        <div className="container-page !max-w-4xl py-8 sm:py-10">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4"><h1 className="text-3xl sm:text-4xl">My orders</h1><Link to="/addresses" className="inline-flex min-h-11 items-center font-semibold text-sea hover:underline">My addresses</Link></div>
            {loading && <Loading />}
            {error && <ErrorState error={error} onRetry={reload} />}
            {!loading && data && (data.data.length ? (
                <>
                    <ul className="grid gap-3">
                        {data.data.map((order) => (
                            <li key={order._id}>
                                <Link to={`/orders/${order.orderRef}`} className="card flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 hover:border-sea sm:p-5">
                                    <div className="min-w-0">
                                        <p className="font-semibold">{order.orderRef}</p>
                                        <p className="text-sm text-ink-soft">{date(order.createdDate)}, {order.items.map((item) => item.name).join(", ")}</p>
                                    </div>
                                    <div className="flex items-center gap-3"><Badge>{order.status}</Badge><span className="font-semibold">{money(order.grandTotal)}</span></div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Pagination page={data.page} totPages={data.totPages} onChange={(value) => { setParams(value > 1 ? { page: value } : {}, { replace: true }); window.scrollTo(0, 0); }} />
                </>
            ) : <EmptyState title="No orders yet" text="Your orders will show up here."><Link to="/shop" className="btn-primary mt-2">Start shopping</Link></EmptyState>)}
        </div>
    );
};
