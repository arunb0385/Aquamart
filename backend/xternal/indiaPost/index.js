/**
 * @file index.js
 * @description Finds the city and state of a pincode with the public India Post service. Only the pincode is sent.
 * @example const pincodeInfo = await indiaPost.getByPincode("600001");
 */
const { states } = require("@config/global");

const serviceUrl = "https://api.postalpincode.in/pincode";
const timeoutMs  = 5000;
const maxCache   = 2000;
const cache      = new Map();

//The service uses some old or short names. It also still lists Ladakh (194...) under Jammu and Kashmir.
const stateAlias = {
    "andaman and nicobar": "Andaman and Nicobar Islands",
    "chattisgarh": "Chhattisgarh",
    "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
    "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
    "orissa": "Odisha",
    "pondicherry": "Puducherry",
    "uttaranchal": "Uttarakhand"
};

const toState = (name) => {
    const text = String(name || "").toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ").trim();
    return stateAlias[text] || states.find(state => state.toLowerCase() === text) || "";
};

exports.getByPincode = async(pincode) => {
    if (cache.has(pincode)) {
        return cache.get(pincode);
    }
    try {
        const response = await fetch(`${serviceUrl}/${pincode}`, { signal: AbortSignal.timeout(timeoutMs) });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const [data] = await response.json();
        const office = data?.PostOffice?.[0];
        const info   = office
            ? { sts: true, msg: "Pincode details", rslt: { pincode, city: String(office.District || "").slice(0, 80), state: pincode.startsWith("194") ? "Ladakh" : toState(office.State) }, error: [] }
            : { sts: false, code: 404, msg: "We could not find this pincode. Please check it, or enter the city and state.", rslt: [], error: [] };

        if (cache.size >= maxCache) {
            cache.delete(cache.keys().next().value);
        }
        cache.set(pincode, info);
        return info;
    } catch (error) {
        console.warn("Pincode lookup failed:", error.message);
        return { sts: false, code: 502, msg: "Pincode lookup is not available. Please enter the city and state.", rslt: [], error: [] };
    }
};
