import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { EmptyState, ErrorState, Loading, Pagination } from "./ui";

export const PageHead = ({ title, children }) => (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="text-2xl sm:text-3xl">{title}</h1>{children}</div>
);

// Waits until typing stops, so not every key press calls the server.
export const SearchInput = ({ onSearch, placeholder }) => {
    const [text, setText] = useState("");
    useEffect(() => {
        const timer = setTimeout(() => onSearch(text.trim()), 350);
        return () => clearTimeout(timer);
    }, [text, onSearch]);
    return (
        <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-ink-soft" />
            <input type="search" maxLength={100} className="input pl-9" placeholder={placeholder} aria-label={placeholder} value={text} onChange={(event) => setText(event.target.value)} />
        </div>
    );
};

export const FilterSelect = ({ label, value, options, onChange }) => (
    <select className="input w-auto max-w-full" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{label}: all</option>
        {options.map((item) => { const [id, name] = Array.isArray(item) ? item : [item, item]; return <option key={id} value={id}>{name}</option>; })}
    </select>
);

// Table with loading, error and empty states. "columns" are the header labels.
export const DataTable = ({ request, columns, emptyTitle, emptyText, renderRow, onPage }) => {
    const { data, loading, error, reload } = request;
    const rows = Array.isArray(data) ? data : data?.data;
    // The last row of the last page was deleted: go to the page that is now the last one.
    const isPastEnd = Boolean(onPage) && !loading && rows?.length === 0 && data.page > 1;
    useEffect(() => { if (isPastEnd) onPage(Math.max(1, data.totPages)); });
    if (error) return <ErrorState error={error} onRetry={reload} />;
    if (isPastEnd) return <Loading />;
    if (!rows) return <Loading />;
    if (!rows.length) return <EmptyState title={emptyTitle} text={emptyText} />;
    return (
        <>
            <div className={`card overflow-x-auto transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
                <table className="w-full text-sm">
                    <thead className="table-head"><tr>{columns.map((name) => <th key={name} scope="col" className="whitespace-nowrap px-4 py-3">{name}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line [&_td]:px-4 [&_td]:py-3">{rows.map(renderRow)}</tbody>
                </table>
            </div>
            {onPage && <Pagination page={data.page} totPages={data.totPages} onChange={onPage} />}
        </>
    );
};
