// A full basket that stands on the edge below it.
export const BasketArt = ({ className = "aq-art" }) => (
    <svg viewBox="0 0 360 230" className={className} aria-hidden="true">
        <path d="M84 128C84 20 276 20 276 128" fill="none" stroke="#04403e" strokeWidth="11" strokeLinecap="round" />
        <g transform="rotate(-24 128 96)">
            <path d="M128 176C92 150 92 88 128 56c36 32 36 94 0 120z" fill="#f2643f" />
            <path d="M128 62c-8-18-24-26-40-26 4 18 18 30 34 34zM128 62c8-18 24-26 40-26-4 18-18 30-34 34z" fill="#d83314" />
            <path d="M112 96q16 12 32 0M110 116q18 13 36 0" fill="none" stroke="#fbc0ae" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g transform="rotate(14 206 90)">
            <path d="M206 176c-34-28-34-92 0-126 34 34 34 98 0 126z" fill="#2f6f97" />
            <path d="M206 50c-8-20-24-30-42-30 4 20 20 33 36 38zM206 50c8-20 24-30 42-30-4 20-20 33-36 38z" fill="#1c4e70" />
            <path d="M206 72v84" stroke="#bfe0f0" strokeWidth="6" strokeLinecap="round" />
        </g>
        <circle cx="262" cy="118" r="30" fill="#ffd45c" />
        <circle cx="262" cy="118" r="22" fill="#fff1bd" />
        <path d="M262 98v40M244 108l36 20M280 108l-36 20" stroke="#ffd45c" strokeWidth="4" />
        <path d="M52 124h256l-26 106H78z" fill="#fff" />
        <path d="M66 152h228M73 180h214M80 208h200M116 136l10 94M158 136l4 94M202 136l-4 94M244 136l-10 94" stroke="#bfe9e5" strokeWidth="7" />
        <rect x="40" y="116" width="280" height="24" rx="12" fill="#04403e" />
    </svg>
);
