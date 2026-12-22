import { Link } from "react-router-dom";

const Mark = () => (
    <svg viewBox="0 0 40 40" className="size-[2.375rem] shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="13" fill="#fff" />
        <path d="M6 20c4-7 9-9.500 14-9.500 4.500 0 8 2.700 10 6.200L35.500 12v16L30 23.300c-2 3.500-5.500 6.200-10 6.200-5 0-10-2.500-14-9.500z" fill="#00827d" />
        <circle cx="14" cy="18" r="1.900" fill="#fff" />
        <path d="M20 14.500c2.200 3.400 2.200 7.600 0 11" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
);

// White lockup, for teal and dark backgrounds.
export const Logo = ({ to = "/" }) => (
    <Link to={to} aria-label="AquaMart home" className="inline-flex min-h-11 items-center gap-2.5 font-display text-2xl leading-none text-white lg:text-[1.75rem]"><Mark />AquaMart</Link>
);
