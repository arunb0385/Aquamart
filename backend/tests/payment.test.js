const { test, before, after, beforeEach } = require("node:test");
const assert                              = require("node:assert/strict");
const crypto                              = require("node:crypto");
const helper                              = require("./helper");

const { post } = helper;
let token, product, orderRef, payment;

before(helper.start);
after(helper.stop);
beforeEach(async () => {
    ({ token } = await helper.createUser());
    product    = await helper.createProduct({ price: 250, stockQty: 10 });
    orderRef   = (await helper.createOrder(token, product, 2)).orderRef;
    payment    = (await post("/web/shop/payment/create", { orderRef }, token)).body.rslt;
});

const details  = async () => (await post("/web/shop/order/getByRef", { orderRef }, token)).body.rslt;
const mockPay  = async () => (await post("/web/shop/payment/mockPay", { orderRef }, token)).body.rslt;
const verify   = (data) => post("/web/shop/payment/verify", { orderRef, ...data }, token);
const entity   = (extra = {}) => ({ id: `pay_${crypto.randomUUID()}`, order_id: payment.gatewayOrderId, amount: payment.amount, currency: "INR", ...extra });
const webhook  = (event, data, { eventId = crypto.randomUUID(), secret = "test-webhook-secret" } = {}) => {
    const body = JSON.stringify({ event, payload: { payment: { entity: data } } });
    return helper.request(helper.app).post("/web/shop/webhook/razorpay")
        .set("Content-Type", "application/json")
        .set("x-razorpay-event-id", eventId)
        .set("x-razorpay-signature", crypto.createHmac("sha256", secret).update(body).digest("hex"))
        .send(body);
};

test("amount is taken from the order, in paise", async () => {
    assert.equal(payment.amount, 54900); // 2 x 250 + 49 delivery
    const again = (await post("/web/shop/payment/create", { orderRef }, token)).body.rslt;
    assert.equal(again.gatewayOrderId, payment.gatewayOrderId);
});

test("a valid signature confirms the order", async () => {
    const res = await verify(await mockPay());
    assert.equal(res.status, 200);
    const order = await details();
    assert.equal(order.status, "Confirmed");
    assert.equal(order.paymentStatus, "Paid");
    assert.equal(order.payment.status, "Paid");
    assert.ok(order.payment.gatewayPaymentId && order.payment.paidDate);
});

test("a wrong signature, payment id or order id is rejected", async () => {
    const paid = await mockPay();
    assert.equal((await verify({ ...paid, razorpay_signature: "0".repeat(64) })).status, 400);
    assert.equal((await verify({ ...paid, razorpay_payment_id: "pay_other" })).status, 400);
    assert.equal((await verify({ ...paid, razorpay_order_id: "order_other" })).status, 400);
    assert.equal((await details()).paymentStatus, "Pending");
});

test("a signature of a cheap order cannot pay another order", async () => {
    const paid  = await mockPay();
    const other = await helper.createOrder(token, await helper.createProduct({ price: 5000 }), 1);
    await post("/web/shop/payment/create", { orderRef: other.orderRef }, token);
    assert.equal((await post("/web/shop/payment/verify", { orderRef: other.orderRef, ...paid }, token)).status, 400);
});

test("repeated verification keeps one successful payment", async () => {
    const paid  = await mockPay();
    const codes = (await Promise.all([1, 2, 3, 4].map(() => verify(paid)))).map(res => res.status);
    assert.deepEqual(codes, [200, 200, 200, 200]);
    const order = await details();
    assert.equal(order.payment.attempts.filter(item => item.status === "Paid").length, 1);
    assert.equal(order.history.filter(item => item.status === "Confirmed").length, 1);
    assert.equal(await helper.stockOf(product), 8);
    assert.equal((await post("/web/shop/payment/create", { orderRef }, token)).status, 409);
});

test("failed and cancelled tries can be retried and never undo a payment", async () => {
    await post("/web/shop/payment/reportOutcome", { orderRef, status: "Failed", reason: "Card declined" }, token);
    assert.equal((await details()).paymentStatus, "Failed");
    await post("/web/shop/payment/reportOutcome", { orderRef, status: "Cancelled" }, token);
    assert.equal((await details()).paymentStatus, "Cancelled");
    await verify(await mockPay());
    await post("/web/shop/payment/reportOutcome", { orderRef, status: "Failed" }, token);
    const order = await details();
    assert.equal(order.paymentStatus, "Paid");
    assert.equal(order.payment.status, "Paid");
});

test("payment after cancellation is flagged for refund", async () => {
    const paid = await mockPay();
    await post("/web/shop/order/cancel", { orderRef }, token);
    const res = await verify(paid);
    assert.equal(res.body.rslt.refundRequired, true);
    const order = await details();
    assert.equal(order.status, "Cancelled");
    assert.equal(order.payment.refundRequired, true);
    assert.equal(await helper.stockOf(product), 10);
});

test("webhook confirms the order and ignores repeated events", async () => {
    const data = entity(), eventId = crypto.randomUUID();
    assert.equal((await webhook("payment.captured", data, { eventId })).status, 200);
    assert.equal((await webhook("payment.captured", data, { eventId })).body.msg, "Event already processed");
    assert.equal((await webhook("order.paid", data)).status, 200);
    const order = await details();
    assert.equal(order.status, "Confirmed");
    assert.equal(order.payment.attempts.length, 1);
});

test("webhook rejects a wrong signature and ignores a wrong amount", async () => {
    assert.equal((await webhook("payment.captured", entity(), { secret: "wrong" })).status, 400);
    await webhook("payment.captured", entity({ amount: 100 }));
    assert.equal((await details()).paymentStatus, "Pending");
});

test("late failed webhook does not undo a paid order", async () => {
    await verify(await mockPay());
    await webhook("payment.failed", entity({ error_description: "Declined" }));
    assert.equal((await details()).paymentStatus, "Paid");
});

test("the same failed try is saved once, from the browser and the webhook", async () => {
    const data = entity({ error_description: "Declined" });
    const fail = (id) => post("/web/shop/payment/reportOutcome", { orderRef, status: "Failed", reason: "Declined", gatewayPaymentId: id }, token);
    await Promise.all([fail(data.id), fail(data.id)]);
    assert.equal((await fail(data.id)).body.rslt.status, "Failed");
    await webhook("payment.failed", data);
    assert.equal((await details()).payment.attempts.length, 1);
    await fail("pay_second");
    assert.equal((await details()).payment.attempts.length, 2);
    await verify(await mockPay());
    assert.equal((await fail(data.id)).body.rslt.status, "Paid");
    assert.equal((await details()).paymentStatus, "Paid");
});

test("returning from the bank page confirms only a valid signature", async () => {
    const back = (body, ref = orderRef) => helper.request(helper.app).post(`/web/shop/callback/razorpay?orderRef=${ref}`).type("form").send(body);
    const failed = await back({ "error[code]": "BAD_REQUEST_ERROR", "error[description]": "Declined by the bank", "error[metadata]": JSON.stringify({ payment_id: "pay_abc12345" }) });
    assert.equal(failed.status, 303);
    assert.equal(failed.headers.location, `/orders/${orderRef}?payment=Failed&reason=Declined+by+the+bank&paymentId=pay_abc12345`);

    const paid = await mockPay();
    assert.match((await back({ ...paid, razorpay_signature: "0".repeat(64) })).headers.location, /payment=Unverified/);
    assert.equal((await details()).paymentStatus, "Pending");
    const other = await helper.createOrder(token, await helper.createProduct(), 1);
    assert.match((await back(paid, other.orderRef)).headers.location, /payment=Unverified/);
    assert.equal((await back(paid, "https://evil.test")).headers.location, "/orders");

    const urls = await Promise.all([back(paid), back(paid)]);
    urls.forEach(res => assert.equal(res.headers.location, `/orders/${orderRef}?payment=Paid`));
    const order = await details();
    assert.equal(order.status, "Confirmed");
    assert.equal(order.payment.attempts.filter(item => item.status === "Paid").length, 1);
});
