import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { useTitle } from "../hooks/useTitle";

export const About = () => {
    useTitle("About and contact");
    const { hash } = useLocation();
    useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
    const contact = [[Phone, "Phone", "+91 90000 00000"], [Mail, "Email", "hello@aquamart.example"], [MapPin, "Store", "Kasimedu Harbour Road, Chennai"], [Clock, "Hours", "6 am to 9 pm, every day"]];
    return (
        <div className="container-page !max-w-6xl py-10 sm:py-14">
            <div className="grid items-center gap-10 md:grid-cols-2">
                <div>
                    <h1 className="text-3xl sm:text-5xl">From the harbour to your kitchen.</h1>
                    <p className="mt-5 max-w-prose leading-relaxed text-ink-soft">AquaMart sells sea fish, freshwater fish and shellfish in the cuts home cooks use. Choose your fish, and we clean it, cut it and pack it on ice.</p>
                    <p className="mt-4 max-w-prose leading-relaxed text-ink-soft">Stock on this site is live. If a product shows as available, it is reserved for you as soon as you place the order.</p>
                </div>
                <img src="/images/products/mackerel.jpg" alt="Four Indian mackerel on a white plate" className="w-full rounded-3xl" />
            </div>
            <section id="contact" className="mt-16 scroll-mt-24">
                <h2 className="text-2xl sm:text-3xl">Contact us</h2>
                <dl className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
                    {contact.map(([Icon, label, value]) => <div key={label}><dt className="flex items-center gap-2 text-sm text-ink-soft"><Icon className="size-4" />{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}
                </dl>
            </section>
        </div>
    );
};
