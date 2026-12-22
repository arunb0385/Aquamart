import { BasketArt } from "./BasketArt";

export const AuthPage = ({ title, children }) => (
    <div className="bg-foam px-4 py-8 sm:py-14">
        <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl bg-white md:grid-cols-[1fr_1.1fr]">
            <div className="hidden flex-col justify-between gap-10 bg-teal pt-10 text-white md:flex">
                <p className="px-10 font-display text-4xl leading-[1.08]">Fish and seafood, cleaned and cut to order.</p>
                <BasketArt className="mx-auto w-4/5" />
            </div>
            <div className="p-6 sm:p-10"><h1 className="text-4xl">{title}</h1>{children}</div>
        </div>
    </div>
);
