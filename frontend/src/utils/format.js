// Whole amounts are shown without paise (₹149), all others with two digits (₹148.50).
const rupees = (digits) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: digits, maximumFractionDigits: digits });
const whole = rupees(0);
const withPaise = rupees(2);
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dayTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export const money = (value) => (Number.isInteger(Math.round(value * 100) / 100) ? whole : withPaise).format(value);
export const date = (value) => day.format(new Date(value));
export const dateTime = (value) => dayTime.format(new Date(value));

// Units that start with a number read better without "per", for example "₹749 / 500 g".
export const perUnit = (unit) => `/ ${unit}`;

// crypto.randomUUID only works on https and localhost, this works everywhere.
export const uuid = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
};
