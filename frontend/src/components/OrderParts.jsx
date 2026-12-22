import { imageUrl } from "../api/client";
import { dateTime, money, perUnit } from "../utils/format";

export const Totals = ({ subTotal, deliveryFee, gstRate, gstAmount, grandTotal }) => (
    <dl className="grid gap-2 text-sm">
        <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd>{money(subTotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-soft">Delivery</dt><dd>{deliveryFee ? money(deliveryFee) : "Free"}</dd></div>
        <div className="mt-1 flex items-baseline justify-between border-t border-line pt-3 text-base font-semibold"><dt>Total</dt><dd className="text-xl font-bold tabular-nums">{money(grandTotal)}</dd></div>
        {gstAmount > 0 && <div className="flex justify-between text-ink-soft"><dt>Includes GST ({gstRate}%)</dt><dd className="tabular-nums">{money(gstAmount)}</dd></div>}
    </dl>
);

export const OrderItems = ({ items }) => (
    <ul className="divide-y divide-line">
        {items.map((item) => (
            <li key={item.productId} className="flex items-center gap-4 py-3">
                <img src={imageUrl(item.image)} alt="" className="size-14 rounded-lg bg-foam object-cover" />
                <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.name}</p>
                    <p className="text-sm text-ink-soft">{item.qty} × {money(item.unitPrice)} {perUnit(item.unit)}</p>
                </div>
                <p className="font-semibold">{money(item.lineTotal)}</p>
            </li>
        ))}
    </ul>
);

export const Address = ({ address }) => (
    <address className="text-sm not-italic leading-relaxed text-ink-soft">
        <span className="font-medium text-ink">{address.fullName}</span><br />
        {address.line1}{address.line2 && <>, {address.line2}</>}<br />
        {address.city}, {address.state} {address.pincode}<br />
        {address.mobileNo}
    </address>
);

export const History = ({ history }) => (
    <ol className="grid gap-3 text-sm">
        {history.map((item, index) => (
            <li key={index} className="border-l-2 border-sea pl-3">
                <p className="font-medium">{item.status}{item.note && <span className="font-normal text-ink-soft">: {item.note}</span>}</p>
                <p className="text-ink-soft">{dateTime(item.at)}</p>
            </li>
        ))}
    </ol>
);
