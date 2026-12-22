import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { offerPercent } from "../components/ProductCard";
import { useApi } from "./useApi";

const search = "shop/product/search";
const PER_AISLE = 11; // More than this is behind "See all".

// One call for each category, so no aisle is missing however many products the store has.
const useShelves = (categories) => {
    const [state, setState] = useState({ shelves: null, error: null });
    const load = useCallback(async () => {
        if (!categories) return;
        try {
            const answers = await Promise.all(categories.map((category) => api(search, { category: category._id, perPage: PER_AISLE })));
            const shelves = answers.map(({ rslt }, index) => ({ category: categories[index], products: rslt.data, total: rslt.totRows }));
            // The fullest aisles come first.
            setState({ shelves: shelves.filter((shelf) => shelf.total).sort((a, b) => b.total - a.total), error: null });
        } catch (error) {
            setState((old) => ({ ...old, error }));
        }
    }, [categories]);
    useEffect(() => { load(); }, [load]);
    return { ...state, reload: load };
};

export const useHomeData = () => {
    const categories = useApi("shop/category/list");
    const aisles = useShelves(categories.data);
    const offers = useApi(search, { onOffer: true, perPage: 50 });
    const fresh = useApi(search, { isFreshCatch: true, perPage: 12 });
    const featured = useApi(search, { isFeatured: true, perPage: 12 });
    const calls = [categories, offers, fresh, featured];
    const list = (call) => call.data?.data || [];
    return {
        loading: calls.some((call) => call.loading) || (!aisles.shelves && !aisles.error),
        error: calls.find((call) => call.error)?.error || aisles.error,
        reload: () => [...calls, aisles].forEach((call) => call.reload()),
        shelves: aisles.shelves || [],
        deals: [...list(offers)].sort((a, b) => offerPercent(b) - offerPercent(a)).slice(0, 16),
        fresh: list(fresh),
        featured: list(featured),
    };
};
