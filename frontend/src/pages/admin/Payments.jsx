import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DataTable, FilterSelect, PageHead, SearchInput } from "../../components/AdminParts";
import { Badge } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useTitle } from "../../hooks/useTitle";
import { dateTime, money } from "../../utils/format";

export const Payments = () => {
    useTitle("Payments");
    // The dashboard opens this page with ?status=refund.
    const [params] = useSearchParams();
    const [filter, setFilter] = useState({ searchVal: "", status: params.get("status") === "refund" ? "refund" : "", page: 1 });
    const change = (data) => setFilter((old) => ({ ...old, page: 1, ...data }));
    const search = useCallback((searchVal) => setFilter((old) => (old.searchVal === searchVal ? old : { ...old, searchVal, page: 1 })), []);
    const { searchVal, status, page } = filter;
    const request = useApi("shop/adminPayment/search", { searchVal, page, perPage: 10, ...(status === "refund" ? { refundRequired: true } : status && { status }) });
    return (
        <>
            <PageHead title="Payments" />
            <div className="mb-4 flex flex-wrap gap-3">
                <SearchInput placeholder="Search order or payment reference" onSearch={search} />
                <FilterSelect label="Status" value={status} options={["Pending", "Paid", "Failed", "Cancelled", ["refund", "Refund due"]]} onChange={(value) => change({ status: value })} />
            </div>
            <DataTable request={request} columns={["Order", "Customer", "Payment reference", "Amount", "Status", "Updated"]} emptyTitle="No payments found" emptyText="Payments will show up here once customers start checkout." onPage={(value) => change({ page: value })}
                renderRow={(item) => (
                    <tr key={item._id}>
                        <td><Link to={`/admin/orders/${item.orderRef}`} className="whitespace-nowrap font-semibold text-sea hover:underline">{item.orderRef}</Link></td>
                        <td className="whitespace-nowrap">{item.userId?.name}</td>
                        <td className="whitespace-nowrap">{item.gatewayPaymentId || <span className="text-ink-soft">Not paid</span>}{item.gateway === "mock" && <span className="ml-2 text-ink-soft">(mock)</span>}</td>
                        <td className="font-semibold">{money(item.amount / 100)}</td>
                        <td><Badge>{item.refundRequired ? "Refund due" : item.status}</Badge></td>
                        <td className="whitespace-nowrap text-ink-soft">{dateTime(item.updatedDate)}</td>
                    </tr>
                )} />
        </>
    );
};
