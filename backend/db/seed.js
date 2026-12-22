//Sample data. Safe to run again: existing users, categories and products are kept as they are.
require("module-alias/register");
const basicSetUp        = require("@config");
const db                = require("@db/connect");
const { createAccount } = require("@db/account");
const dbQuery           = require("@db/query");
const { toSlug }        = require("@utils/common");

//Stops the seed when a database call fails.
const getRslt = (info) => {
    if (!info.sts) {
        throw new Error(`${info.msg} ${JSON.stringify(info.error)}`);
    }
    return info.rslt;
};

const image = (name) => `/images/products/${name}.jpg`;

const categories = [
    { name: "Sea Fish", image: image("mackerel"), description: "Seer, pomfret, snapper and more from the coast" },
    { name: "Freshwater Fish", image: image("rohu"), description: "Rohu, catla and tilapia from clean farms" },
    { name: "Prawns", image: image("tiger-prawns"), description: "Tiger and white prawns, cleaned on request" },
    { name: "Crabs", image: image("mud-crab"), description: "Meaty mud crabs and blue swimmers" },
    { name: "Squid & Shellfish", image: image("squid"), description: "Squid and mussels for quick cooking" },
    { name: "Dried Fish", image: image("dried-anchovy"), description: "Sun dried and packed for the pantry" }
];

const products = [
    { category: "Sea Fish", name: "Seer Fish Steaks", image: "seer-fish", price: 899, mrp: 1050, unit: "kg", stockQty: 25, isFeatured: true, isFreshCatch: true, description: "Firm, thick-cut vanjaram steaks with a single centre bone. Made for tawa fry and fish curry." },
    { category: "Sea Fish", name: "White Pomfret", image: "white-pomfret", price: 749, unit: "500 g", stockQty: 18, isFeatured: true, description: "Delicate, buttery white flesh with very few bones. Best shallow fried whole or steamed." },
    { category: "Sea Fish", name: "Red Snapper", image: "red-snapper", price: 649, mrp: 720, unit: "kg", stockQty: 14, isFreshCatch: true, description: "Sweet, lean sankara with bright skin that crisps well. Good for grilling and tangy curries." },
    { category: "Sea Fish", name: "Indian Mackerel", image: "mackerel", price: 289, unit: "kg", stockQty: 40, isFreshCatch: true, description: "Oily, full-flavoured ayala rich in omega-3. Marinate with chilli and turmeric, then fry." },
    { category: "Sea Fish", name: "Oil Sardine", image: "sardine", price: 199, mrp: 240, unit: "kg", stockQty: 35, isFreshCatch: true, description: "Small mathi with soft bones and a rich taste. A coastal everyday favourite for curry or fry." },
    { category: "Sea Fish", name: "Yellowfin Tuna", image: "yellowfin-tuna", price: 559, unit: "kg", stockQty: 4, description: "Dense, meaty tuna that holds its shape. Sear it quickly or cube it for a dry roast." },
    { category: "Sea Fish", name: "Salmon Fillet", image: "salmon-fillet", price: 799, mrp: 950, unit: "250 g", stockQty: 12, isFeatured: true, description: "Skin-on fillet with even marbling. Pan sear skin side down or bake with lemon and dill." },
    { category: "Freshwater Fish", name: "Rohu Curry Cut", image: "rohu", price: 249, unit: "kg", stockQty: 30, isFeatured: true, description: "Cleaned and curry-cut rohu with a mild, slightly sweet taste. Ideal for mustard gravies." },
    { category: "Freshwater Fish", name: "Catla", image: "catla", price: 269, unit: "kg", stockQty: 22, description: "Large freshwater carp with a rich head portion. Great in slow-cooked curries." },
    { category: "Freshwater Fish", name: "Tilapia", image: "tilapia", price: 219, mrp: 260, unit: "kg", stockQty: 28, description: "Mild white fish that takes on any marinade. Easy to grill, bake or fry on a weeknight." },
    { category: "Prawns", name: "Tiger Prawns", image: "tiger-prawns", price: 699, mrp: 820, unit: "500 g", stockQty: 20, isFeatured: true, isFreshCatch: true, description: "Large, juicy prawns with a firm bite. Peel and devein, then toss in garlic butter or masala." },
    { category: "Prawns", name: "White Prawns", image: "white-prawns", price: 399, unit: "500 g", stockQty: 32, description: "Medium prawns with a clean, sweet taste. Suited to biryani, thokku and stir fries." },
    { category: "Crabs", name: "Mud Crab", image: "mud-crab", price: 949, unit: "kg", stockQty: 8, isFeatured: true, description: "Heavy crabs with meaty claws. Crack the shell and simmer in a pepper-rich gravy." },
    { category: "Crabs", name: "Blue Swimmer Crab", image: "blue-swimmer-crab", price: 499, mrp: 580, unit: "kg", stockQty: 15, isFreshCatch: true, description: "Tender, sweet meat in a thin shell. Cooks fast in soups, roasts and masalas." },
    { category: "Squid & Shellfish", name: "Whole Squid", image: "squid", price: 379, unit: "500 g", stockQty: 16, description: "Cleaned tubes and tentacles. Cook for two minutes on high heat to keep it tender." },
    { category: "Squid & Shellfish", name: "Green Mussels", image: "green-mussels", price: 299, unit: "pack", stockQty: 0, description: "Plump mussels in the shell. Steam with garlic and coconut until they open." },
    { category: "Dried Fish", name: "Dried Anchovy", image: "dried-anchovy", price: 179, mrp: 210, unit: "250 g", stockQty: 45, description: "Crisp nethili with a deep, savoury taste. Fry as a side or add to kuzhambu." }
];

//Admins go to the "user" collection, customers to the "customer" collection.
const seedAccount = async(collection, name, mobileNo, email, password) => {
    const info = await createAccount(collection, { name, mobileNo, email, password });
    console.log(info.msg);
};

const seed = async () => {
    getRslt(await basicSetUp.init());
    const { seedAdminEmail, seedAdminPassword, seedCustomerEmail, seedCustomerPassword } = process.env;
    await seedAccount("user", "Store Admin", "9000000001", seedAdminEmail, seedAdminPassword);
    await seedAccount("customer", "Demo Customer", "9000000002", seedCustomerEmail, seedCustomerPassword);

    const categoryDb = new dbQuery("category");
    const productDb  = new dbQuery("product");
    const addOnce    = async (table, data) => {
        const slug = toSlug(data.name);
        const { record } = getRslt(await table.findOne({ query: { slug, transSts: 1 } }));
        return record || getRslt(await table.insert({ query: { ...data, slug } }));
    };
    const categoryId = {};
    for (const item of categories) {
        categoryId[item.name] = (await addOnce(categoryDb, item))._id;
    }
    for (const item of products) {
        await addOnce(productDb, { ...item, category: categoryId[item.category], image: image(item.image) });
    }
    console.log(`Seed completed: ${categories.length} categories, ${products.length} products`);
};

seed().catch(error => {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
}).finally(() => db.closeConnection());
