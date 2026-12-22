import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";

// Loads data for a page. Returns { data, loading, error, reload, setData }.
export const useApi = (path, body = {}) => {
    const [state, setState] = useState({ data: null, loading: true, error: null });
    const lastCall = useRef(0);
    const bodyKey = JSON.stringify(body);

    const reload = useCallback(async () => {
        const call = ++lastCall.current;
        setState((old) => ({ ...old, loading: true, error: null }));
        try {
            const { rslt } = await api(path, JSON.parse(bodyKey));
            // Ignore slow answers of an older search.
            if (call === lastCall.current) setState({ data: rslt, loading: false, error: null });
        } catch (error) {
            if (call === lastCall.current) setState({ data: null, loading: false, error });
        }
    }, [path, bodyKey]);

    useEffect(() => {
        reload();
        // Leaving the page makes any running call outdated.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        return () => { lastCall.current++; };
    }, [reload]);

    const setData = useCallback((data) => setState({ data, loading: false, error: null }), []);
    return { ...state, reload, setData };
};
