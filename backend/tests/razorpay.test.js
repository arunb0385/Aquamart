//Runs the real Razorpay mode. Only the network call of the SDK is replaced.
process.env.paymentMode       = "razorpay";
process.env.razorpayKeyId     = "rzp_test_dummy";
process.env.razorpayKeySecret = "dummy-secret";

const { test, before, after } = require("node:test");
const assert                  = require("node:assert/strict");
const crypto                  = require("node:crypto");
const Module                  = require("node:module");

let sentOrder, isGatewayDown = false, paidItems = [];
class FakeRazorpay {
    orders = {
        create: async (data) => {
            sentOrder = data;
            if (isGatewayDown) {
                throw { statusCode: 401, error: { description: "Authentication failed" } };
            }
            return { id: `order_${crypto.randomUUID()}`, ...data };
        },
        fetchPayments: async () => {
            if (isGatewayDown) {
                throw { statusCode: 500 };
            }
            return { items: paidItems };
        }
    };
}
const load = Module._load;
Module._load = (name, ...rest) => (name === "razorpay") ? FakeRazorpay : load(name, ...rest);

const helper = require("./helper");
const { post } = helper;
before(helper.start);
after(helper.stop);

test("creates the gateway order in paise and verifies with the key secret", async () => {
    const { token }    = await helper.createUser();
    const { orderRef } = await helper.createOrder(token, await helper.createProduct({ price: 250 }), 2);
    const { rslt }     = (await post("/web/shop/payment/create", { orderRef }, token)).body;
    assert.deepEqual(sentOrder, { amount: 54900, currency: "INR", receipt: orderRef });
    assert.equal(rslt.keyId, "rzp_test_dummy");
    assert.equal(JSON.stringify(rslt).includes("dummy-secret"), false);
    assert.equal((await post("/web/shop/payment/mockPay", { orderRef }, token)).status, 404);

    const paymentId = "pay_test123";
    const sign = (secret) => crypto.createHmac("sha256", secret).update(`${rslt.gatewayOrderId}|${paymentId}`).digest("hex");
    const body = { orderRef, razorpay_order_id: rslt.gatewayOrderId, razorpay_payment_id: paymentId };
    assert.equal((await post("/web/shop/payment/verify", { ...body, razorpay_signature: sign("wrong") }, token)).status, 400);
    const res = await post("/web/shop/payment/verify", { ...body, razorpay_signature: sign("dummy-secret") }, token);
    assert.equal(res.body.rslt.status, "Confirmed");
});

test("a gateway failure returns 502 and the order can be retried", async () => {
    const { token }    = await helper.createUser();
    const { orderRef } = await helper.createOrder(token, await helper.createProduct());
    isGatewayDown = true;
    const failed = await post("/web/shop/payment/create", { orderRef }, token);
    assert.equal(failed.status, 502);
    assert.equal(JSON.stringify(failed.body).includes("Authentication"), false);
    isGatewayDown = false;
    assert.equal((await post("/web/shop/payment/create", { orderRef }, token)).status, 200);
});

test("a payment made without coming back to the store is still found", async () => {
    const Payment = require("@core/shop/models/Payment");
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ price: 1000, stockQty: 10 });
    const start = async () => {
        const { orderRef } = await helper.createOrder(token, product, 1);
        await post("/web/shop/payment/create", { orderRef }, token);
        return orderRef;
    };
    const paid   = (id, amount = 100000) => [{ id: "pay_failed", status: "failed", amount, currency: "INR" }, { id, status: "captured", amount, currency: "INR" }];
    const status = async (orderRef) => (await post("/web/shop/order/getByRef", { orderRef }, token)).body.rslt;
    const expire = (orderRef, minutes = 1) => helper.table("order").findOneAndUpdate({ query: { orderRef }, updInfo: { $set: { expiresAt: new Date(Date.now() - (minutes * 60000)) } } });

    //The customer opens the order again.
    const first = await start();
    assert.equal((await post("/web/shop/payment/check", { orderRef: first }, token)).body.rslt.isPaid, false);
    paidItems = paid("pay_a", 5);
    assert.equal((await post("/web/shop/payment/check", { orderRef: first }, token)).body.rslt.isPaid, false);
    paidItems = paid("pay_a");
    assert.equal((await post("/web/shop/payment/check", { orderRef: first }, token)).body.rslt.isPaid, true);
    assert.equal((await status(first)).status, "Confirmed");

    //The customer presses Pay again: no second payment.
    paidItems = [];
    const second = await start();
    paidItems = paid("pay_b");
    assert.equal((await post("/web/shop/payment/create", { orderRef: second }, token)).body.rslt.mode, "paid");
    assert.equal((await status(second)).status, "Confirmed");

    //The time is over: paid is confirmed, a silent gateway waits, unpaid is cancelled.
    paidItems = [];
    const third = await start();
    await expire(third);
    paidItems = paid("pay_c");
    await new Payment("payment").releaseExpired();
    assert.equal((await status(third)).status, "Confirmed");
    paidItems = [];
    const fourth = await start();
    await expire(fourth);
    isGatewayDown = true;
    await new Payment("payment").releaseExpired();
    assert.equal((await status(fourth)).status, "Pending");
    await expire(fourth, 16);
    await new Payment("payment").releaseExpired();
    isGatewayDown = false;
    assert.equal((await status(fourth)).status, "Cancelled");
    assert.equal(await helper.stockOf(product), 7);
});

test("an order above the Razorpay limit is refused before stock is taken", async () => {
    const { token } = await helper.createUser();
    const product   = await helper.createProduct({ price: 300000, stockQty: 5 });
    await post("/web/shop/cart/add", { productId: String(product._id), qty: 2 }, token);
    const res = await post("/web/shop/order/create", { requestKey: crypto.randomUUID(), address: helper.address }, token);
    assert.equal(res.status, 409);
    assert.match(res.body.msg, /at most/);
    assert.equal(await helper.stockOf(product), 5);
});
