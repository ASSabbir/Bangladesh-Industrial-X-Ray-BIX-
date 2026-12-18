import { useEffect, useState } from "react";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import ProjectCard from "../components/ProjectCard";
import Loader from "../components/Loader";
import EmptyState from "../components/EmptyState";
import PageTransition from "../components/PageTransition";
import img1 from "../assets/image/b3.webp";

const PAGE_SIZE = 6;

export default function PreviousProjects() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    api
      .get("/projects")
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
        <PageHeader image={img1} eyebrow="Our Track Record" title="Completed Projects" breadcrumb={[{ label: "Completed Projects" }]} />
        <section className="py-12 md:py-20 bg-background">
          <div className="container-page">
            {loading ? (
              <Loader />
            ) : items.length === 0 ? (
              <EmptyState title="No projects published yet" />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {paged.map((p) => (
                    <ProjectCard key={p._id} project={p} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav aria-label="Project pages" className="flex flex-wrap justify-center gap-2 mt-12">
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
      </div>
    </PageTransition>
  );
}