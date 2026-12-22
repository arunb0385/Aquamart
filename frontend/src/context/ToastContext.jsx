import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const nextId = useRef(1);

    const remove = useCallback((id) => setToasts((list) => list.filter((item) => item.id !== id)), []);
    const show = useCallback((message, type = "success") => {
        const id = nextId.current++;
        setToasts((list) => [...list.slice(-2), { id, message, type }]);
        setTimeout(() => remove(id), 4500);
    }, [remove]);

    return (
        <ToastContext.Provider value={show}>
            {children}
            <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 xl:bottom-6">
                {toasts.map(({ id, message, type }) => (
                    <div key={id} className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-white/25 bg-ink px-4 py-3 text-sm text-white shadow-lg">
                        {type === "error" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-[#ff9c7d]" /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-[#7fd6c9]" />}
                        <span className="flex-1">{message}</span>
                        <button onClick={() => remove(id)} aria-label="Close message" className="-m-3 grid size-10 shrink-0 place-items-center"><X className="size-4" /></button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};
