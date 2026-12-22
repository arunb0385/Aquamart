const { test, before, after } = require("node:test");
const assert                  = require("node:assert/strict");
const crypto                  = require("node:crypto");
const helper                  = require("./helper");

const { post, address } = helper;
before(helper.start);
after(helper.stop);

const list  = async (token) => (await post("/web/shop/address/list", {}, token)).body.rslt;
const add   = (token, data = {}) => post("/web/shop/address/addUpd", { ...address, ...data }, token);
const order = async (token, data) => {
    const product = await helper.createProduct();
    await post("/web/shop/cart/add", { productId: String(product._id), qty: 1 }, token);
    return post("/web/shop/order/create", { requestKey: crypto.randomUUID(), ...data }, token);
};

test("address add, edit, default and delete", async () => {
    const { token } = await helper.createUser();
    const home = (await add(token)).body.rslt;
    const work = (await add(token, { label: "Work", line1: "45 Anna Salai" })).body.rslt;
    assert.equal((await add(token, { proId: home._id, city: "Madurai" })).body.rslt.city, "Madurai");

    await post("/web/shop/address/setDefault", { proId: home._id }, token);
    assert.deepEqual((await list(token)).map(item => [item._id, item.isDefault]), [[home._id, true], [work._id, false]]);
    await post("/web/shop/address/setDefault", { proId: work._id }, token);
    assert.deepEqual((await list(token)).map(item => item.isDefault), [true, false]);

    assert.equal((await post("/web/shop/address/delete", { proId: work._id }, token)).status, 200);
    assert.deepEqual((await list(token)).map(item => item._id), [home._id]);
});

test("address validation and limit", async () => {
    const { token } = await helper.createUser();
    const res = await add(token, { fullName: "A", mobileNo: "123", line1: "x", city: "", state: "Tamilnadu", pincode: "012345" });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.error).sort(), ["city", "fullName", "line1", "mobileNo", "pincode", "state"]);
    for (let count = 1; count <= 10; count++) {
        assert.equal((await add(token, { line1: `${count} Beach Road` })).status, 201);
    }
    assert.equal((await add(token)).status, 409);
});

test("customers cannot use, edit or delete addresses of others", async () => {
    const [owner, other] = await Promise.all([helper.createUser(), helper.createUser()]);
    const { _id } = (await add(owner.token)).body.rslt;
    assert.equal((await list(other.token)).length, 0);
    assert.equal((await add(other.token, { proId: _id })).status, 404);
    assert.equal((await post("/web/shop/address/setDefault", { proId: _id }, other.token)).status, 404);
    assert.equal((await post("/web/shop/address/delete", { proId: _id }, other.token)).status, 404);
    assert.equal((await order(other.token, { addressId: _id })).status, 404);
    assert.equal((await list(owner.token)).length, 1);
});

test("an order copies the saved address, which is offered first next time", async () => {
    const { token } = await helper.createUser();
    const home = (await add(token)).body.rslt;
    await add(token, { label: "Work", line1: "45 Anna Salai" });
    const placed = (await order(token, { addressId: home._id })).body.rslt;
    assert.deepEqual(placed.address, { line2: "", ...address });
    assert.equal((await list(token))[0]._id, home._id);

    await add(token, { proId: home._id, line1: "99 New Street" });
    const saved = (await post("/web/shop/order/getByRef", { orderRef: placed.orderRef }, token)).body.rslt;
    assert.equal(saved.address.line1, address.line1);
});

test("a new address is saved from checkout only when asked, and only once", async () => {
    const { token } = await helper.createUser();
    assert.equal((await order(token, { address })).status, 201);
    assert.equal((await list(token)).length, 0);
    assert.equal((await order(token, { address, saveAs: "Work" })).status, 201);
    assert.equal((await order(token, { address, saveAs: "Work" })).status, 201);
    assert.deepEqual((await list(token)).map(item => item.label), ["Work"]);

    const missing = await order(token, {});
    assert.equal(missing.status, 400);
    assert.ok(missing.body.error.address);
});

test("pincode lookup maps state names and never blocks when it fails", async (t) => {
    const { token } = await helper.createUser();
    const lookup = (pincode) => post("/web/shop/address/getByPincode", { pincode }, token);
    let answer = () => Response.json([{ Status: "Success", PostOffice: [{ District: "Raipur", State: "Chattisgarh" }] }]);
    const fake = t.mock.method(globalThis, "fetch", async () => answer());

    assert.deepEqual((await lookup("492001")).body.rslt, { pincode: "492001", city: "Raipur", state: "Chhattisgarh" });
    await lookup("492001");
    assert.equal(fake.mock.callCount(), 1); // the second answer comes from memory
    assert.equal((await lookup("12")).status, 400);

    answer = () => Response.json([{ Status: "Error", PostOffice: null }]);
    assert.equal((await lookup("999999")).status, 404);
    answer = () => { throw new Error("offline"); };
    assert.equal((await lookup("600001")).status, 502);
});

test("limits hold when many requests arrive at the same moment", async () => {
    const { token } = await helper.createUser();
    const saved = await Promise.all(Array.from({ length: 14 }, (_, index) => add(token, { line1: `${index} Beach Road` })));
    assert.equal(saved.filter(res => res.status === 201).length, 10);
    assert.equal((await list(token)).length, 10);

    const productId = String((await helper.createProduct({ stockQty: 500 }))._id);
    const toCart    = (qty) => post("/web/shop/cart/add", { productId, qty }, token);
    await toCart(1);
    await Promise.all([19, 19, 19, 19, 19].map(toCart));
    assert.equal((await post("/web/shop/cart/get", {}, token)).body.rslt.items[0].qty, 20);
});
