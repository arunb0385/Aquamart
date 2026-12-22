import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Where each visited page was scrolled to, by history entry.
const positions = new Map();

// A new page opens at the top. "Back" returns to the old place as soon as the page is long enough again.
export const ScrollPosition = () => {
    const { key, pathname, hash } = useLocation();
    const type = useNavigationType();
    const lastPath = useRef(null);

    useLayoutEffect(() => {
        const isSamePath = lastPath.current === pathname;
        const isFirst = lastPath.current === null;
        lastPath.current = pathname;
        const target = type === "POP" ? positions.get(key) || 0 : 0;
        const save = () => positions.set(key, window.scrollY);
        let frame;
        const stop = () => cancelAnimationFrame(frame);

        // A changed filter replaces the address and keeps the place. The browser itself handles a reload.
        if (!isFirst && !(isSamePath && (type === "REPLACE" || hash))) {
            window.scrollTo(0, 0);
            const until = Date.now() + 3000;
            const restore = () => {
                if (document.documentElement.scrollHeight - window.innerHeight >= target) window.scrollTo(0, target);
                else if (Date.now() < until) frame = requestAnimationFrame(restore);
            };
            if (target) restore();
        }
        const events = ["wheel", "touchstart", "keydown", "mousedown"];
        events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
        window.addEventListener("scroll", save, { passive: true });
        return () => {
            stop();
            events.forEach((name) => window.removeEventListener(name, stop));
            window.removeEventListener("scroll", save);
        };
    }, [key, pathname, hash, type]);

    useLayoutEffect(() => {
        window.history.scrollRestoration = "manual";
        const onLeave = () => { window.history.scrollRestoration = "auto"; };
        window.addEventListener("pagehide", onLeave);
        return () => window.removeEventListener("pagehide", onLeave);
    }, []);
    return null;
};
