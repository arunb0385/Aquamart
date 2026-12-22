const { test, before, after } = require("node:test");
const assert                  = require("node:assert/strict");
const crypto                  = require("node:crypto");
const helper                  = require("./helper");

const { post, address } = helper;
before(helper.start);
after(helper.stop);

const create = (token, extra = {}) => post("/web/shop/order/create", { requestKey: crypto.randomUUID(), address, ...extra }, token);

test("totals come from the database and items are a snapshot", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ price: 199.99, stockQty: 10 });
    await post("/web/shop/cart/add", { productId: String(product._id), qty: 3 }, token);

    //Prices or items sent by the browser are rejected.
    assert.equal((await create(token, { grandTotal: 1 })).status, 400);
    assert.equal((await create(token, { expectedTotal: 1 })).status, 409);

    const res = await create(token);
    assert.equal(res.status, 201);
    const order = res.body.rslt;
    assert.match(order.orderRef, /^AQM-\d{8}-[A-Z0-9]{6}$/);
    assert.equal(order.subTotal, 599.97);
    assert.equal(order.deliveryFee, 49);
    assert.equal(order.grandTotal, 648.97);
    //599.97 with 5% GST included
    assert.deepEqual([order.gstRate, order.gstAmount], [5, 28.57]);
    assert.equal(await helper.stockOf(product), 7);

    await helper.table("product").findOneAndUpdate({ query: { _id: product._id }, updInfo: { $set: { price: 5, name: "Renamed" } } });
    const saved = (await post("/web/shop/order/getByRef", { orderRef: order.orderRef }, token)).body.rslt;
    assert.equal(saved.items[0].unitPrice, 199.99);
    assert.equal(saved.items[0].name, product.name);
    assert.equal((await post("/web/shop/cart/get", {}, token)).body.rslt.items.length, 0);
});

test("delivery is free above the limit", async () => {
    const { token } = await helper.createUser();
    const order = await helper.createOrder(token, await helper.createProduct({ price: 500 }), 2);
    assert.equal(order.deliveryFee, 0);
    assert.equal(order.grandTotal, 1000);
});

test("the same request creates one order, even in parallel", async () => {
    const { token, userId } = await helper.createUser();
    const product = await helper.createProduct({ stockQty: 10 });
    await post("/web/shop/cart/add", { productId: String(product._id), qty: 2 }, token);
    const requestKey = crypto.randomUUID();
    await Promise.all([1, 2, 3].map(() => create(token, { requestKey })));
    const again = await create(token, { requestKey });
    assert.equal(again.status, 200);
    assert.equal((await helper.table("order").countDocuments({ query: { userId } })).rslt, 1);
    assert.equal(await helper.stockOf(product), 8);
});

test("the last item is sold only once", async () => {
    const product = await helper.createProduct({ stockQty: 1 });
    const buyers  = await Promise.all([1, 2, 3, 4].map(() => helper.createUser()));
    await Promise.all(buyers.map(({ token }) => post("/web/shop/cart/add", { productId: String(product._id), qty: 1 }, token)));
    const codes = (await Promise.all(buyers.map(({ token }) => create(token)))).map(res => res.status);
    assert.equal(codes.filter(code => code === 201).length, 1);
    assert.equal(codes.filter(code => code === 409).length, 3);
    assert.equal(await helper.stockOf(product), 0);
});

test("customers cannot open or cancel orders of others", async () => {
    const [owner, other] = await Promise.all([helper.createUser(), helper.createUser()]);
    const { orderRef } = await helper.createOrder(owner.token, await helper.createProduct());
    assert.equal((await post("/web/shop/order/getByRef", { orderRef }, other.token)).status, 404);
    assert.equal((await post("/web/shop/order/cancel", { orderRef }, other.token)).status, 404);
    assert.equal((await post("/web/shop/payment/create", { orderRef }, other.token)).status, 404);
});

test("cancelling returns the stock exactly once", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ stockQty: 10 });
    const { orderRef } = await helper.createOrder(token, product, 4);
    assert.equal(await helper.stockOf(product), 6);
    await Promise.all([1, 2, 3].map(() => post("/web/shop/order/cancel", { orderRef }, token)));
    assert.equal(await helper.stockOf(product), 10);
});

test("expired unpaid orders release their stock", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ stockQty: 10 });
    const order     = await helper.createOrder(token, product, 3);
    await helper.table("order").findOneAndUpdate({ query: { _id: order._id }, updInfo: { $set: { expiresAt: new Date(Date.now() - 1000) } } });
    const Order = require("@core/shop/models/Order");
    assert.equal((await new Order("order").releaseExpired()).rslt, 1);
    assert.equal(await helper.stockOf(product), 10);
    assert.equal((await post("/web/shop/payment/create", { orderRef: order.orderRef }, token)).status, 409);
});

test("admin status changes follow the order flow", async () => {
    const { token } = await helper.createUser();
    const admin     = (await helper.createUser("Admin")).token;
    const { orderRef } = await helper.createOrder(token, await helper.createProduct());
    const move = async (status) => (await post("/web/shop/adminOrder/updateStatus", { orderRef, status }, admin)).status;

    assert.equal(await move("Confirmed"), 409); // only a verified payment confirms an order
    assert.equal(await move("Shipped"), 409);
    await post("/web/shop/payment/create", { orderRef }, token);
    const paid = (await post("/web/shop/payment/mockPay", { orderRef }, token)).body.rslt;
    await post("/web/shop/payment/verify", { orderRef, ...paid }, token);
    assert.equal(await move("Delivered"), 409);
    assert.equal(await move("Processing"), 200);
    assert.equal(await move("Shipped"), 200);
    assert.equal(await move("Cancelled"), 409);
    assert.equal(await move("Delivered"), 200);
});

test("inactive and low stock products cannot be added or ordered", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ stockQty: 5 });
    const productId = String(product._id);
    const setProduct = (data) => helper.table("product").findOneAndUpdate({ query: { _id: product._id }, updInfo: { $set: data } });
    const getIssue   = async () => (await post("/web/shop/cart/get", {}, token)).body.rslt;

    await post("/web/shop/cart/add", { productId, qty: 3 }, token);
    assert.equal((await getIssue()).items[0].issue, "");
    assert.equal((await post("/web/shop/cart/add", { productId, qty: 3 }, token)).status, 409);

    await setProduct({ stockQty: 1 });
    assert.equal((await getIssue()).items[0].issue, "Only 1 left in stock");

    await setProduct({ stockQty: 5, status: "Inactive" });
    const cart = await getIssue();
    assert.equal(cart.items[0].issue, "This product is no longer available");
    assert.equal(cart.canCheckout, false);
    assert.equal((await post("/web/shop/cart/add", { productId, qty: 1 }, token)).status, 404);
    assert.equal((await create(token)).status, 409);
    assert.equal(await helper.stockOf(product), 5);
});

test("one cart becomes one order, also from two checkout tabs", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ stockQty: 10 });
    const productId = String(product._id);
    await post("/web/shop/cart/add", { productId, qty: 2 }, token);
    const codes = (await Promise.all([1, 2, 3, 4].map(() => create(token)))).map(res => res.status).sort();
    assert.deepEqual(codes, [201, 409, 409, 409]);
    assert.equal(await helper.stockOf(product), 8);
    await post("/web/shop/cart/add", { productId, qty: 1 }, token);
    assert.equal((await create(token)).status, 201);
    assert.equal(await helper.stockOf(product), 7);
});

test("less can always be taken from the cart when the stock has fallen", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ stockQty: 10 });
    const productId = String(product._id);
    await post("/web/shop/cart/add", { productId, qty: 8 }, token);
    await helper.table("product").findOneAndUpdate({ query: { _id: product._id }, updInfo: { $set: { stockQty: 3 } } });
    assert.equal((await post("/web/shop/cart/update", { productId, qty: 7 }, token)).status, 200);
    assert.equal((await post("/web/shop/cart/update", { productId, qty: 9 }, token)).status, 409);
    const { items } = (await post("/web/shop/cart/get", {}, token)).body.rslt;
    assert.deepEqual([items[0].qty, items[0].issue], [7, "Only 3 left in stock"]);
});

test("customers do not receive internal order fields", async () => {
    const { token } = await helper.createUser();
    const { orderRef } = await helper.createOrder(token, await helper.createProduct());
    const order = (await post("/web/shop/order/getByRef", { orderRef }, token)).body.rslt;
    ["requestKey", "cartNo", "createdBy", "updatedBy", "transSts"].forEach(key => assert.equal(key in order, false, key));
    assert.deepEqual(Object.keys(order.history[0]).sort(), ["at", "note", "status"]);
});
