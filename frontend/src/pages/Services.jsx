import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import ServiceCard from "../components/ServiceCard";
import Loader from "../components/Loader";
import EmptyState from "../components/EmptyState";
import PageTransition from "../components/PageTransition";
import CategoryTabs from "../components/CategoryTabs";
import Pagination from "../components/Pagination";
import img1 from "../assets/image/b2.webp";

const PAGE_SIZE = 9;

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("All");
  const [page, setPage] = useState(1);

  useEffect(() => {
    api
      .get("/services")
      .then((res) => setServices(res.data.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const tabs = useMemo(() => ["All", ...new Set(services.map((s) => s.category).filter(Boolean))], [services]);
  const filtered = tab === "All" ? services : services.filter((s) => s.category === tab);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const goToPage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PageTransition>
      <div>
        <PageHeader image={img1} eyebrow="Non-Destructive Testing" title="Our Services" breadcrumb={[{ label: "Services" }]} />
        <section className="py-12 md:py-20 bg-background">
          <div className="container-page">
            {loading ? (
              <Loader />
            ) : services.length === 0 ? (
              <EmptyState title="No services published yet" />
            ) : (
              <>
                <CategoryTabs tabs={tabs} active={tab} onChange={(t) => { setTab(t); setPage(1); }} />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {paged.map((s) => (
                    <ServiceCard key={s._id} service={s} />
                  ))}
                </div>
                <Pagination page={page} totalPages={totalPages} onChange={goToPage} />
              </>
            )}
          </div>
        </section>
      </div>
    </PageTransition>
  );
}