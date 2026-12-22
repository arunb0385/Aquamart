const { test, before, after } = require("node:test");
const assert                  = require("node:assert/strict");
const helper                  = require("./helper");

const { post } = helper;
let admin;
before(async () => {
    await helper.start();
    admin = (await helper.createUser("Admin")).token;
});
after(helper.stop);

test("category and product CRUD", async () => {
    const category = (await post("/web/shop/adminCategory/addUpd", { name: "Sea Fish" }, admin)).body.rslt;
    assert.equal((await post("/web/shop/adminCategory/addUpd", { name: "sea  fish" }, admin)).status, 409);

    const data    = { name: "Seer Fish", description: "Thick cut steaks", category: category._id, image: "https://example.com/seer.jpg", price: 899.5, unit: "kg", stockQty: 5 };
    const created = await post("/web/shop/adminProduct/addUpd", data, admin);
    assert.equal(created.status, 201);
    const proId = created.body.rslt._id;

    //Stock is not sent, so it must not change.
    const { stockQty, ...withoutStock } = data;
    const updated = await post("/web/shop/adminProduct/addUpd", { ...withoutStock, proId, price: 950 }, admin);
    assert.equal(updated.body.rslt.price, 950);
    assert.equal(updated.body.rslt.stockQty, stockQty);

    assert.equal((await post("/web/shop/adminCategory/delete", { proId: category._id }, admin)).status, 409);
    assert.equal((await post("/web/shop/adminProduct/delete", { proId }, admin)).status, 200);
    assert.equal((await post("/web/shop/product/getById", { proId })).status, 404);
    assert.equal((await post("/web/shop/adminCategory/delete", { proId: category._id }, admin)).status, 200);
});

test("product validation", async () => {
    const res = await post("/web/shop/adminProduct/addUpd", { name: "", description: "x", category: "abc", image: "javascript:alert(1)", price: -1, stockQty: -5 }, admin);
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.error).sort(), ["category", "description", "image", "name", "price", "stockQty"]);
    //An empty form shows every missing field at once.
    const empty = await post("/web/shop/adminProduct/addUpd", { name: "", description: "", category: "", image: "", price: null, stockQty: null }, admin);
    assert.deepEqual(Object.keys(empty.body.error).sort(), ["category", "description", "image", "name", "price", "stockQty"]);
    assert.equal((await post("/web/shop/product/getById", { proId: "123" })).status, 400);
    assert.equal((await post("/web/shop/product/getById", { proId: "f".repeat(24) })).status, 404);
});

test("image upload checks the file content", async () => {
    const file = Buffer.from("<script>alert(1)</script>").toString("base64");
    assert.equal((await post("/web/shop/adminProduct/uploadImage", { file }, admin)).status, 400);
});

test("search, filter, sort, pagination and hidden products", async () => {
    const first    = await helper.createProduct({ name: "Zebra Fish (big)", price: 300 });
    const category = first.category;
    await helper.createProduct({ name: "Apple Snail", price: 100, category });
    await helper.createProduct({ name: "Milk Fish", price: 200, category });
    await helper.createProduct({ name: "Hidden Fish", price: 50, category, status: "Inactive" });

    const search = async (body) => (await post("/web/shop/product/search", { category: String(category), ...body })).body.rslt;
    assert.deepEqual((await search({ sortBy: "priceLow" })).data.map(item => item.price), [100, 200, 300]);
    assert.equal((await search({ searchVal: "fish (BIG" })).totRows, 1);
    const page = await search({ sortBy: "name", page: 2, perPage: 2 });
    assert.equal(page.totPages, 2);
    assert.deepEqual(page.data.map(item => item.name), ["Zebra Fish (big)"]);
});

test("price, discount, stock and category filters", async () => {
    const first    = await helper.createProduct({ name: "Plain", price: 100, stockQty: 3 });
    const category = first.category;
    await helper.createProduct({ name: "Ten off", price: 270, mrp: 300, category, stockQty: 0 });
    await helper.createProduct({ name: "Half off", price: 400, mrp: 800, category, stockQty: 2 });
    const other = await helper.createProduct({ name: "Other", price: 500, stockQty: 1 });

    const names = async (body) => (await post("/web/shop/product/search", { categories: [String(category)], sortBy: "priceLow", ...body })).body.rslt.data.map(item => item.name);
    assert.deepEqual(await names({ minPrice: 100, maxPrice: 270 }), ["Plain", "Ten off"]);
    assert.deepEqual(await names({ onOffer: true }), ["Ten off", "Half off"]);
    assert.deepEqual(await names({ minDiscount: 10 }), ["Ten off", "Half off"]);
    assert.deepEqual(await names({ minDiscount: 11 }), ["Half off"]);
    assert.deepEqual(await names({ inStock: true }), ["Plain", "Half off"]);
    assert.deepEqual(await names({ categories: [String(category), String(other.category)], minPrice: 300 }), ["Half off", "Other"]);
    assert.equal((await post("/web/shop/product/search", { minPrice: -1 })).status, 400);
});

test("adding stock keeps orders placed at the same moment", async () => {
    const product  = await helper.createProduct({ stockQty: 5 });
    const proId    = String(product._id);
    const addStock = (qty) => post("/web/shop/adminProduct/addStock", { proId, qty }, admin);
    const { token } = await helper.createUser();

    await Promise.all([addStock(10), helper.createOrder(token, product, 3), addStock(20)]);
    assert.equal(await helper.stockOf(product), 32);

    for (const qty of [null, 0, -5, 1.5]) {
        const res = await addStock(qty);
        assert.equal(res.status, 400);
        assert.ok(res.body.error.qty);
    }
    assert.equal((await addStock(99999)).status, 409);
    assert.equal(await helper.stockOf(product), 32);
    assert.equal((await post("/web/shop/adminProduct/addStock", { proId: "f".repeat(24), qty: 1 }, admin)).status, 404);
});

test("two admins cannot undo each other without noticing", async () => {
    const product = await helper.createProduct({ stockQty: 5 });
    const proId   = String(product._id);
    const open    = async () => (await post("/web/shop/adminProduct/getById", { proId }, admin)).body.rslt;
    const save    = (form, data) => post("/web/shop/adminProduct/addUpd", { proId, editNo: form.editNo, name: form.name, description: form.description, category: String(form.category._id), image: form.image, price: form.price, ...data }, admin);

    const [first, second] = [await open(), await open()];
    //Orders change the stock, that must not count as an edit.
    await helper.createOrder((await helper.createUser()).token, product, 2);
    assert.equal((await save(second, { price: 500 })).status, 200);
    assert.equal((await save(first, { description: "Changed description" })).status, 409);
    assert.equal((await open()).price, 500);
    assert.equal((await save(await open(), { description: "Changed description" })).status, 200);
    const now = await open();
    assert.deepEqual([now.price, now.description, now.stockQty], [500, "Changed description", 3]);
});
