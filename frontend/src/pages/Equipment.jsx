import { useEffect, useState } from "react";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import EquipmentCard from "../components/EquipmentCard";
import Loader from "../components/Loader";
import EmptyState from "../components/EmptyState";
import PageTransition from "../components/PageTransition";
import Pagination from "../components/Pagination";
import img1 from "../assets/image/b5.webp";

const PAGE_SIZE = 8;

export default function Equipment() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    api
      .get("/equipment")
      .then((res) => setItems(res.data.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const totalPages = Math.ceil(items.length / PAGE_SIZE);
  const paged = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const goToPage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PageTransition>
      <div>
        <PageHeader image={img1} eyebrow="Our Fleet" title="Inspection Equipment" breadcrumb={[{ label: "Equipment" }]} />
        <section className="py-12 md:py-20 bg-background">
          <div className="container-page">
            {loading ? (
              <Loader />
            ) : items.length === 0 ? (
              <EmptyState title="No equipment published yet" />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {paged.map((e) => (
                    <EquipmentCard key={e._id} item={e} />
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