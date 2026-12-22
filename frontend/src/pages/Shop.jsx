import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import { Basket } from "../components/Basket";
import { Items } from "../components/ProductCard";
import { EmptyState, ErrorState, Loading, Modal, Pagination } from "../components/ui";
import { useApi } from "../hooks/useApi";
import { useTitle } from "../hooks/useTitle";
import { money } from "../utils/format";

const sortOptions = { newest: "Newest first", priceLow: "Price: low to high", priceHigh: "Price: high to low", name: "Name: A to Z" };
const priceRanges = [
    { min: "", max: "299", label: "Under ₹300" },
    { min: "300", max: "499", label: "₹300 to ₹499" },
    { min: "500", max: "799", label: "₹500 to ₹799" },
    { min: "800", max: "", label: "₹800 and above" },
];
const discounts = ["5", "10", "15"];
const amount = (value) => (/^\d{1,6}$/.test(value || "") ? value : "");

const Group = ({ title, children }) => (
    <fieldset className="border-t border-line py-5 first:border-0 first:pt-0">
        <legend className="float-left mb-2 w-full font-bold">{title}</legend>
        <div className="clear-both">{children}</div>
    </fieldset>
);
const Option = ({ label, ...props }) => (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem] hover:text-sea lg:min-h-9">
        <input {...props} className="size-[1.125rem] shrink-0 accent-teal" /> {label}
    </label>
);

const Filters = ({ filter, categories, setFilter, prefix }) => {
    const applyPrice = (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const [min, max] = [amount(form.get("min")), amount(form.get("max"))];
        // Typed the wrong way round: swap instead of showing nothing.
        setFilter(min && max && Number(min) > Number(max) ? { min: max, max: min } : { min, max });
    };
    const toggleCategory = (id) => {
        const next = filter.categories.includes(id) ? filter.categories.filter((item) => item !== id) : [...filter.categories, id];
        setFilter({ category: next.join(",") });
    };
    return (
        <>
            <Group title="Category">{categories.map((item) => <Option key={item._id} type="checkbox" label={item.name} checked={filter.categories.includes(item._id)} onChange={() => toggleCategory(item._id)} />)}</Group>
            <Group title="Price">
                <Option type="radio" name={`${prefix}-price`} label="Any price" checked={!filter.min && !filter.max} onChange={() => setFilter({ min: "", max: "" })} />
                {priceRanges.map(({ min, max, label }) => <Option key={label} type="radio" name={`${prefix}-price`} label={label} checked={filter.min === min && filter.max === max} onChange={() => setFilter({ min, max })} />)}
                <form key={`${filter.min}-${filter.max}`} onSubmit={applyPrice} className="mt-2 flex items-center gap-2">
                    <input name="min" inputMode="numeric" pattern="\d{1,6}" title="Numbers only" defaultValue={filter.min} placeholder="Min" aria-label="Lowest price in rupees" className="input min-w-0 px-2" />
                    <span aria-hidden="true">to</span>
                    <input name="max" inputMode="numeric" pattern="\d{1,6}" title="Numbers only" defaultValue={filter.max} placeholder="Max" aria-label="Highest price in rupees" className="input min-w-0 px-2" />
                    <button className="btn-outline shrink-0 px-3">Go</button>
                </form>
            </Group>
            <Group title="Discount">
                <Option type="radio" name={`${prefix}-discount`} label="All products" checked={!filter.offer && !filter.discount} onChange={() => setFilter({ offer: "", discount: "" })} />
                <Option type="radio" name={`${prefix}-discount`} label="Any offer" checked={filter.offer && !filter.discount} onChange={() => setFilter({ offer: "1", discount: "" })} />
                {discounts.map((value) => <Option key={value} type="radio" name={`${prefix}-discount`} label={`${value}% off or more`} checked={filter.discount === value} onChange={() => setFilter({ offer: "", discount: value })} />)}
            </Group>
            <Group title="Availability">
                <Option type="checkbox" label="In stock only" checked={filter.stock} onChange={() => setFilter({ stock: filter.stock ? "" : "1" })} />
                <Option type="checkbox" label="Fresh catch" checked={filter.fresh} onChange={() => setFilter({ fresh: filter.fresh ? "" : "1" })} />
            </Group>
        </>
    );
};

const priceLabel = ({ min, max }) => {
    if (min && max) return `${money(min)} to ${money(max)}`;
    return min ? `${money(min)} and above` : `Up to ${money(max)}`;
};

// All filters live in the URL, so a search can be shared and is still there after "Back".
export const Shop = () => {
    const [params, setParams] = useSearchParams();
    const [showFilters, setShowFilters] = useState(false);
    const { data } = useApi("shop/category/list");
    const categories = data || [];
    // Typed in the address the wrong way round: swap, as the form does.
    const range = [amount(params.get("min")), amount(params.get("max"))];
    const [min, max] = range[0] && range[1] && Number(range[0]) > Number(range[1]) ? [range[1], range[0]] : range;
    const filter = {
        q: (params.get("q") || "").trim().slice(0, 100),
        categories: (params.get("category") || "").split(",").filter((id) => /^[a-f\d]{24}$/i.test(id)).slice(0, 50),
        min,
        max,
        discount: discounts.includes(params.get("discount")) ? params.get("discount") : "",
        offer: params.get("offer") === "1",
        fresh: params.get("fresh") === "1",
        stock: params.get("stock") === "1",
    };
    const sortBy = Object.hasOwn(sortOptions, params.get("sort") || "") ? params.get("sort") : "newest";
    const page = Math.min(1000, Math.max(1, parseInt(params.get("page"), 10) || 1));

    // "Up to ₹299" includes ₹299.50, so no price falls between two ranges.
    const result = useApi("shop/product/search", {
        searchVal: filter.q, sortBy, page, perPage: 12,
        ...(filter.categories.length && { categories: filter.categories }),
        ...(filter.min && { minPrice: Number(filter.min) }),
        ...(filter.max && { maxPrice: Number(filter.max) + 0.99 }),
        ...(filter.discount && { minDiscount: Number(filter.discount) }),
        ...(filter.offer && { onOffer: true }),
        ...(filter.fresh && { isFreshCatch: true }),
        ...(filter.stock && { inStock: true }),
    });
    const products = result.data;

    const setFilter = (changes) => {
        const next = new URLSearchParams(params);
        if (!("page" in changes)) next.delete("page");
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
        // Replaced, not added, so "Back" leaves the shop instead of undoing one filter at a time.
        setParams(next, { replace: true });
    };
    // A page number that no longer exists opens the last page.
    const lastPage = products?.totRows > 0 && !result.loading && page > products.totPages ? products.totPages : 0;
    useEffect(() => {
        if (lastPage) setParams((old) => { const next = new URLSearchParams(old); next.set("page", lastPage); return next; }, { replace: true });
    }, [lastPage, setParams]);
    const clearAll = () => setParams(sortBy === "newest" ? {} : { sort: sortBy }, { replace: true });

    // A hidden or deleted category, for example from an old link.
    const unknown = data ? filter.categories.filter((id) => !categories.some((item) => item._id === id)) : [];
    const chips = [
        ...(filter.q ? [{ label: `“${filter.q}”`, clear: { q: "" } }] : []),
        ...categories.filter((item) => filter.categories.includes(item._id)).map((item) => ({ label: item.name, clear: { category: filter.categories.filter((id) => id !== item._id).join(",") } })),
        ...(unknown.length ? [{ label: "Category not available", clear: { category: filter.categories.filter((id) => !unknown.includes(id)).join(",") } }] : []),
        ...(filter.min || filter.max ? [{ label: priceLabel(filter), clear: { min: "", max: "" } }] : []),
        ...(filter.discount ? [{ label: `${filter.discount}% off or more`, clear: { discount: "" } }] : []),
        ...(filter.offer ? [{ label: "On offer", clear: { offer: "" } }] : []),
        ...(filter.fresh ? [{ label: "Fresh catch", clear: { fresh: "" } }] : []),
        ...(filter.stock ? [{ label: "In stock", clear: { stock: "" } }] : []),
    ];
    let title = "All products";
    if (filter.q) title = `Results for “${filter.q}”`;
    else if (filter.categories.length === 1) title = categories.find((item) => item._id === filter.categories[0])?.name || title;
    else if (filter.offer && !filter.categories.length) title = "Offers";
    else if (filter.fresh && !filter.categories.length) title = "Fresh catch";
    useTitle(title);

    const count = products ? `${products.totRows} ${products.totRows === 1 ? "product" : "products"}` : "";
    const filters = (prefix) => <Filters filter={filter} categories={categories} setFilter={setFilter} prefix={prefix} />;
    return (
        <div className="aq-shell aq-shell-shop">
            <aside aria-label="Filters" className="aq-filters">
                <div className="mb-4 flex min-h-11 items-center justify-between"><h2 className="text-2xl">Filters</h2>{chips.length > 0 && <button className="min-h-11 text-sm font-semibold text-sea hover:underline" onClick={clearAll}>Clear all</button>}</div>
                {filters("side")}
            </aside>
            <div className="aq-main !block">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                    <div>
                        <h1 className="text-3xl sm:text-4xl">{title}</h1>
                        <p className="mt-1 min-h-6 text-ink-soft" aria-live="polite">{count}</p>
                    </div>
                    <div className="flex w-full gap-3 sm:w-auto">
                        <button className="btn-outline flex-1 lg:hidden" onClick={() => setShowFilters(true)}><SlidersHorizontal className="size-4" />Filters{chips.length > 0 && ` (${chips.length})`}</button>
                        <select className="input min-w-0 flex-1 font-semibold sm:w-52" aria-label="Sort by" value={sortBy} onChange={(event) => setFilter({ sort: event.target.value === "newest" ? "" : event.target.value })}>
                            {Object.entries(sortOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </div>
                </div>
                {chips.length > 0 && (
                    <ul aria-label="Selected filters" className="mt-3 flex flex-wrap gap-2">
                        {chips.map((item) => <li key={item.label}><button className="flex min-h-11 items-center gap-1.5 rounded-full bg-foam px-3 text-sm font-semibold hover:bg-tide lg:min-h-9" onClick={() => setFilter(item.clear)} aria-label={`Remove filter ${item.label}`}>{item.label}<X className="size-4" /></button></li>)}
                    </ul>
                )}
                <div className="mt-5" aria-busy={result.loading}>
                    {result.error && <ErrorState error={result.error} onRetry={result.reload} />}
                    {!products && result.loading && <Loading label="Loading products" />}
                    {products && (products.data.length ? (
                        <div className={`transition-opacity ${result.loading ? "opacity-50" : ""}`}>
                            <Items products={products.data} className="aq-shelf" />
                            <Pagination page={products.page} totPages={products.totPages} onChange={(value) => { setFilter({ page: String(value) }); window.scrollTo(0, 0); }} />
                        </div>
                    ) : (
                        <EmptyState title="No products found" text="Try another word or remove a filter."><button className="btn-dark mt-2" onClick={() => setParams({}, { replace: true })}>Show all products</button></EmptyState>
                    ))}
                </div>
            </div>
            <Basket />
            {showFilters && (
                <Modal title="Filters" onClose={() => setShowFilters(false)}>
                    {filters("modal")}
                    <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-3 border-t border-line bg-white p-4">
                        <button className="btn-outline flex-1" disabled={!chips.length} onClick={clearAll}>Clear all</button>
                        <button className="btn-primary flex-1" onClick={() => setShowFilters(false)}>{products ? `Show ${products.totRows}` : "Show"}</button>
                    </div>
                </Modal>
            )}
        </div>
    );
};
