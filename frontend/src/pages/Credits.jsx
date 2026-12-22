import { useTitle } from "../hooks/useTitle";
import { photoCredits } from "../utils/photoCredits";

const link = "text-sea underline underline-offset-4 hover:no-underline";

export const Credits = () => {
    useTitle("Photo credits");
    return (
        <div className="container-page !max-w-6xl py-8 sm:py-10">
            <h1 className="text-3xl sm:text-4xl">Photo credits</h1>
            <p className="mt-3 max-w-prose text-ink-soft">Product photos come from Wikimedia Commons. We cropped and resized each one. Cropped versions of CC BY-SA photos are shared under the same licence. The photos are examples and may differ from the cut or variety you receive.</p>
            <ul className="mt-8 grid gap-x-8 sm:grid-cols-2">
                {photoCredits.map(([file, product, title, author, licence, licenceUrl, source]) => (
                    <li key={file} className="flex gap-4 border-t border-line py-4">
                        <img src={`/images/products/${file}.jpg`} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded-xl" />
                        <div className="min-w-0">
                            <h2 className="font-sans text-base font-semibold">{product}</h2>
                            <p className="text-[0.9375rem] [overflow-wrap:anywhere]"><a href={source} target="_blank" rel="noreferrer" className={link}>{title}</a> by {author}, <a href={licenceUrl} target="_blank" rel="noreferrer license" className={link}>{licence}</a></p>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
};
