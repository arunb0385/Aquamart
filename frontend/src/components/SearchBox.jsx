import { useEffect, useId, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { api, imageUrl } from "../api/client";
import { money, perUnit } from "../utils/format";

export const SearchBox = ({ categories }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [params] = useSearchParams();
    const listId = useId();
    const query = params.get("q") || "";
    const [text, setText] = useState(query);
    const [found, setFound] = useState({ text: "", products: [] });
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const word = text.trim();

    // Shows the current search on the shop page and is empty on every other page.
    useEffect(() => { setText(query); setOpen(false); }, [query, pathname]);
    useEffect(() => {
        if (!open || word.length < 2) return undefined;
        let isCurrent = true;
        const timer = setTimeout(() => {
            api("shop/product/search", { searchVal: word, perPage: 5 })
                .then(({ rslt }) => isCurrent && setFound({ text: word, products: rslt.data }))
                .catch(() => {}); // Suggestions are optional, pressing Enter still searches.
        }, 200);
        return () => { isCurrent = false; clearTimeout(timer); };
    }, [open, word]);

    const options = word.length < 2 ? [] : [
        ...categories.filter((item) => item.name.toLowerCase().includes(word.toLowerCase())).map((item) => ({ key: item._id, to: `/shop?category=${item._id}`, name: item.name, note: "Category", image: item.image })),
        ...(found.text === word ? found.products : []).map((item) => ({ key: item._id, to: `/product/${item._id}`, name: item.name, note: `${money(item.price)} ${perUnit(item.unit)}`, image: item.image })),
    ];
    const go = (to) => {
        if (!to.startsWith("/shop?q=")) setText("");
        setOpen(false);
        setActive(-1);
        navigate(to);
    };
    const submit = (event) => {
        event.preventDefault();
        if (open && options[active]) go(options[active].to);
        else go(word ? `/shop?q=${encodeURIComponent(word)}` : "/shop");
    };
    const onKeyDown = (event) => {
        if (event.key === "Escape") setOpen(false);
        if (!["ArrowDown", "ArrowUp"].includes(event.key) || !options.length) return;
        event.preventDefault();
        setOpen(true);
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((old) => (old < 0 && step < 0 ? options.length - 1 : (old + step + options.length) % options.length));
    };
    const showList = open && options.length > 0;

    return (
        <form role="search" onSubmit={submit} className="aq-search" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
            <input type="search" maxLength={100} value={text} placeholder="Search for fish, prawns or crab" aria-label="Search products" autoComplete="off"
                role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
                onChange={(event) => { setText(event.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
            <button aria-label="Search"><Search size={20} /></button>
            <ul id={listId} role="listbox" aria-label="Suggestions" hidden={!showList} className="aq-suggest">
                {options.map((item, index) => (
                    <li key={item.key} id={`${listId}-${index}`} role="option" aria-selected={index === active} onMouseDown={(event) => event.preventDefault()} onClick={() => go(item.to)} onMouseEnter={() => setActive(index)}>
                        <img src={imageUrl(item.image)} alt="" /><b>{item.name}</b><span>{item.note}</span>
                    </li>
                ))}
            </ul>
        </form>
    );
};
