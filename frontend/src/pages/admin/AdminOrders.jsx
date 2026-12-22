import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { DataTable, FilterSelect, PageHead, SearchInput } from "../../components/AdminParts";
import { Badge } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useTitle } from "../../hooks/useTitle";
import { dateTime, money } from "../../utils/format";

export const AdminOrders = () => {
    useTitle("Orders");
    const [filter, setFilter] = useState({ searchVal: "", status: "", paymentStatus: "", page: 1 });
    const change = (data) => setFilter((old) => ({ ...old, page: 1, ...data }));
    const search = useCallback((searchVal) => setFilter((old) => (old.searchVal === searchVal ? old : { ...old, searchVal, page: 1 })), []);
    const request = useApi("shop/adminOrder/search", { ...Object.fromEntries(Object.entries(filter).filter(([, value]) => value)), perPage: 10 });
    return (
        <>
            <PageHead title="Orders" />
            <div className="mb-4 flex flex-wrap gap-3">
                <SearchInput placeholder="Search reference, name or mobile" onSearch={search} />
                <FilterSelect label="Order" value={filter.status} options={["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"]} onChange={(status) => change({ status })} />
                <FilterSelect label="Payment" value={filter.paymentStatus} options={["Pending", "Paid", "Failed", "Cancelled"]} onChange={(paymentStatus) => change({ paymentStatus })} />
            </div>
            <DataTable request={request} columns={["Order", "Customer", "Placed", "Total", "Payment", "Status"]} emptyTitle="No orders found" emptyText="Orders will show up here once customers check out." onPage={(page) => change({ page })}
                renderRow={(order) => (
                    <tr key={order._id}>
                        <td><Link to={`/admin/orders/${order.orderRef}`} className="whitespace-nowrap font-semibold text-sea hover:underline">{order.orderRef}</Link></td>
                        <td className="whitespace-nowrap">{order.address.fullName}{order.userId?.name && order.userId.name !== order.address.fullName && <span className="block text-ink-soft">Account: {order.userId.name}</span>}</td>
                        <td className="whitespace-nowrap text-ink-soft">{dateTime(order.createdDate)}</td>
                        <td className="font-semibold">{money(order.grandTotal)}</td>
                        <td><Badge>{order.refundRequired ? "Refund due" : order.paymentStatus}</Badge></td>
                        <td><Badge>{order.status}</Badge></td>
                    </tr>
                )} />
        </>
    );
};
