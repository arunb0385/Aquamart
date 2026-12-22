import { useEffect } from "react";

export const useTitle = (title) => {
    useEffect(() => {
        document.title = title ? `${title} | AquaMart` : "AquaMart | Fresh fish and seafood";
    }, [title]);
};
