import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import PageImage from "../components/PageImage";
import PageTransition from "../components/PageTransition";
import Loader from "../components/Loader";
import EmptyState from "../components/EmptyState";
import RichText from "../components/RichText";
import { plainText } from "../utils/richText";
import { CATEGORY_OPTIONS } from "../constants/categories";
import img1 from "../assets/image/b2.webp";
import { createPortal } from "react-dom";

const PAGE_SIZE = 9;
const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function GalleryModal({ item, onClose }) {
  // Close on Escape and stop the page scrolling behind the popup.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    const previousOverflow = document.body.style.overflow;
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  // Rendered into <body>, so it is always centred on the screen at any scroll position.
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col w-full max-w-5xl max-h-full overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 h-10 w-10 rounded-full bg-black/60 text-white text-lg hover:bg-black">
          ✕
        </button>

        <div className="min-h-0 overflow-y-auto overscroll-contain">
          <div className="bg-neutral-950">
            <PageImage src={item.image} label={item.title} className="w-full h-[42vh] sm:h-[60vh] object-contain" />
          </div>

          <div className="px-6 py-6 sm:px-10 sm:py-8">
            <h3 className="text-2xl sm:text-3xl font-bold text-primary leading-tight">{item.title}</h3>
            <RichText text={item.description} className="mt-3 text-base text-textmuted" />

            {(item.projectName || item.date || item.category) && (
              <dl className="mt-6 pt-5 border-t border-black/10 flex flex-wrap gap-x-12 gap-y-4">
                {[["Project", item.projectName], ["Date", item.date && formatDate(item.date)], ["Category", item.category]]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-semibold uppercase tracking-wider text-textmuted/60">{label}</dt>
                      <dd className="mt-1 font-semibold text-primary">{value}</dd>
                    </div>
                  ))}
              </dl>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function Gallery() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("All");
  const [page, setPage] = useState(1);
  const [active, setActive] = useState(null);

  useEffect(() => {
    api
      .get("/gallery")
      .then((res) => setItems(res.data.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const tabs = useMemo(() => {
    const present = new Set(items.map((g) => g.category).filter(Boolean));
    return ["All", ...CATEGORY_OPTIONS.filter((c) => present.has(c))];
  }, [items]);

  const filtered = tab === "All" ? items : items.filter((g) => g.category === tab);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const goToPage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PageTransition>
      <div>
        <PageHeader image={img1} eyebrow="Our Work" title="Gallery" breadcrumb={[{ label: "Gallery" }]} />

        <section className="py-12 md:py-20 bg-background">
          <div className="container-page">
            {loading ? (
              <Loader />
            ) : items.length === 0 ? (
              <EmptyState title="No gallery items published yet" />
            ) : (
              <>
                <div className="flex flex-wrap justify-center gap-2 mb-10">
                  {tabs.map((t) => (
                    <button
                      key={t}
                      onClick={() => { setTab(t); setPage(1); }}
                      aria-pressed={tab === t}
                      className={`px-5 py-2 rounded-full text-sm font-semibold border transition-colors ${
                        tab === t ? "bg-primary border-primary text-white" : "bg-white border-black/10 text-textmuted hover:border-primary/40"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {paged.map((g) => (
                    <button
                      key={g._id}
                      onClick={() => setActive(g)}
                      className="group flex flex-col text-left bg-white rounded-2xl border border-black/5 p-3 shadow-sm transition-shadow duration-300 hover:shadow-xl"
                    >
                      <div className="w-full aspect-[4/3] overflow-hidden rounded-xl">
                        <PageImage src={g.image} label={g.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      </div>

                      <div className="flex flex-col flex-1 px-2 pt-4 pb-2">
                        <h3 className="text-lg font-bold text-primary leading-snug line-clamp-2">{g.title}</h3>
                        {g.description && <p className="mt-2 text-sm text-textmuted line-clamp-2">{plainText(g.description)}</p>}
                        <div className="mt-auto pt-4">
                          <div className="flex items-center justify-between gap-3 border-t border-black/10 pt-3 text-sm">
                            <span className="text-textmuted">{g.category}</span>
                            <span className="ml-auto font-semibold text-primary">View more →</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav aria-label="Gallery pages" className="flex flex-wrap justify-center gap-2 mt-12">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => goToPage(p)}
                        aria-current={p === page ? "page" : undefined}
                        className={`h-10 min-w-10 px-3 rounded-lg text-sm font-semibold ${p === page ? "bg-primary text-white" : "bg-white border border-black/10 text-primary"}`}
                      >
                        {p}
                      </button>
                    ))}
                  </nav>
                )}
              </>
            )}
          </div>
        </section>

        {active && <GalleryModal item={active} onClose={() => setActive(null)} />}
      </div>
    </PageTransition>
  );
}