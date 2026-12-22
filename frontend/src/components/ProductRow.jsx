import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { calm } from "../utils/motion";
import { Card } from "./ProductCard";

// A row of products that scrolls sideways, in a tinted panel.
export const ProductRow = ({ id, title, note, link, products }) => {
    const list = useRef(null);
    const [edge, setEdge] = useState({ start: true, end: false });
    const measure = () => {
        const row = list.current;
        if (row) setEdge({ start: row.scrollLeft < 4, end: row.scrollLeft + row.clientWidth > row.scrollWidth - 4 });
    };
    useEffect(() => {
        measure();
        window.addEventListener("resize", measure);
        return () => window.removeEventListener("resize", measure);
    }, [products]);
    const move = (side) => list.current.scrollBy({ left: side * list.current.clientWidth * 0.8, behavior: calm() ? "auto" : "smooth" });
    return (
        <section id={id} tabIndex={-1} className="aq-aisle aq-deals" aria-labelledby={`${id}-title`}>
            <div className="aq-head">
                <h2 id={`${id}-title`}>{title}</h2>
                <p>{note}</p>
                {link}
                {!(edge.start && edge.end) && (
                    <div className="aq-arrows">
                        <button type="button" disabled={edge.start} onClick={() => move(-1)} aria-label={`Previous: ${title}`}><ArrowLeft size={20} /></button>
                        <button type="button" disabled={edge.end} onClick={() => move(1)} aria-label={`More: ${title}`}><ArrowRight size={20} /></button>
                    </div>
                )}
            </div>
            <ul ref={list} className="aq-row" onScroll={measure}>{products.map((product) => <li key={product._id}><Card product={product} /></li>)}</ul>
        </section>
    );
};
