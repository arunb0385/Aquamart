import { Link } from "react-router-dom";
import { EmptyState } from "../components/ui";
import { useTitle } from "../hooks/useTitle";

export const NotFound = () => {
    useTitle("Page not found");
    return <div className="container-page py-16"><EmptyState main title="This page swam away" text="The address may be wrong, or the page was removed."><Link to="/" className="btn-dark mt-2">Go to home</Link></EmptyState></div>;
};
