//package includes
const { crypto, jwt, bCryptJs, zod } = require("@npm");

//our includes
const { env, regex } = require("@config/global");

exports.strFirstCap = (str) => str.charAt(0).toUpperCase() + str.slice(1);

//Keeps the letters of every language, for example Tamil.
exports.toSlug = (str) => str.normalize("NFC").toLowerCase().trim().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");

//Makes user text safe to use inside a RegExp.
exports.escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

//Search text to a case-insensitive mongo condition.
exports.toPattern = (str) => ({ $regex: exports.escapeRegex(str), $options: "i" });

//Same rule as zod uses, for example no "name@example..com".
exports.isValidEmail = (value) => zod.email().safeParse(value).success;

//Uploaded file, store picture or http(s) address.
exports.isValidImage = (value) => {
    if (regex.localImage.test(value)) {
        return true;
    }
    try {
        return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
        return false;
    }
};

//Money is added up in paise (integers) to avoid decimal rounding mistakes.
exports.toPaise  = (rupees) => Math.round(rupees * 100);
exports.toRupees = (paise) => paise / 100;

exports.lineTotal = (unitPrice, qty) => exports.toRupees(exports.toPaise(unitPrice) * qty);

//The only place where totals are calculated. Used by both cart and order.
exports.calculateTotals = (items) => {
    const subTotal    = items.reduce((total, item) => total + (exports.toPaise(item.unitPrice) * item.qty), 0);
    const deliveryFee = ((subTotal === 0) || (subTotal >= exports.toPaise(env.freeDeliveryAbove))) ? 0 : exports.toPaise(env.deliveryFee);
    //Prices include GST: of 105 rupees at 5%, 5 rupees are GST.
    const gstAmount   = Math.round((subTotal * env.gstRate) / (100 + env.gstRate));
    return {
        subTotal: exports.toRupees(subTotal),
        gstRate: env.gstRate,
        gstAmount: exports.toRupees(gstAmount),
        deliveryFee: exports.toRupees(deliveryFee),
        grandTotal: exports.toRupees(subTotal + deliveryFee)
    };
};

exports.randomCode = (length = 6) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return Array.from({ length }, () => chars[crypto.randomInt(chars.length)]).join("");
};

//Example: AQM-20261222-7KQ2MX
exports.createOrderRef = () => `AQM-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${exports.randomCode(6)}`;

//Login token. The role decides in which collection the account is looked up (see authHandler).
exports.createToken = (userId, role) => jwt.sign({ userId, role }, env.jwtSecret, { expiresIn: env.jwtExpiry, jwtid: crypto.randomUUID() });

//Compares with a dummy when the email is unknown, so both cases take the same time.
const dummyHash = bCryptJs.hashSync("not-a-real-password", env.saltRounds);
exports.comparePassword = (password, hash) => bCryptJs.compare(password, hash || dummyHash);
