import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/axios";
import PageHeader from "../components/PageHeader";
import PageTransition from "../components/PageTransition";
import Loader from "../components/Loader";
import EmptyState from "../components/EmptyState";
import RichText from "../components/RichText";
import WorkingProcessRoadmap from "../components/WorkingProcessRoadmap";
import { useSeo } from "../components/Seo";
import { useContactModal } from "../context/ContactModalContext";
import { resolveImageUrl } from "../utils/resolveImageUrl";
import img1 from "../assets/image/b3.webp";

const panel = "bg-white rounded-2xl border border-black/5 shadow-sm p-6 sm:p-8";
const heading = "text-xl font-bold text-primary mb-4";

export default function ServiceDetail() {
  const { slug } = useParams();
  const { openContactModal } = useContactModal();
  const [service, setService] = useState(null);
  const [categoryGallery, setCategoryGallery] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    api
      .get(`/services/${slug}`)
      .then((res) => setService(res.data.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  // Gallery photos from the same category as this service.
  useEffect(() => {
    if (!service?.category) return setCategoryGallery([]);
    api
      .get(`/gallery?category=${encodeURIComponent(service.category)}`)
      .then((res) => setCategoryGallery(res.data.data))
      .catch(() => setCategoryGallery([]));
  }, [service?.category]);

  useSeo(service?.title, service?.shortDescription);

  if (loading) return <Loader />;
  if (notFound || !service) return <EmptyState title="Service not found" message="This service may have been removed or renamed." />;

  return (
    <PageTransition>
      <div>
        <PageHeader
          eyebrow={service.category}
          title={service.title}
          image={img1}
          breadcrumb={[{ to: "/services", label: "Services" }, { label: service.title }]}
        />

        <section className="py-12 md:py-16 bg-background">
          <div className="container-page grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-2 space-y-8 min-w-0">
              {service.shortDescription && (
                <RichText text={service.shortDescription} className="text-xl text-primary font-medium" />
              )}

              {service.image && (
                <img
                  src={resolveImageUrl(service.image)}
                  alt={service.title}
                  className="w-full aspect-[16/9] object-cover rounded-2xl shadow-md"
                />
              )}

              {(service.introduction || service.detailedDescription) && (
                <div className={panel}>
                  <h2 className={heading}>Overview</h2>
                  <RichText text={service.introduction} className="text-textmuted" />
                  {service.detailedDescription && <RichText text={service.detailedDescription} className="text-textmuted mt-4" />}
                </div>
              )}

              {service.features?.length > 0 && (
                <div className={panel}>
                  <h2 className={heading}>Why Choose This Service</h2>
                  <ul className="grid sm:grid-cols-2 gap-3">
                    {service.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-3 rounded-xl bg-background p-4">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-white">✓</span>
                        <span className="text-textmuted">{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {service.workingProcess?.length > 0 && (
                <div>
                  <h2 className={heading}>Our Working Process</h2>
                  <WorkingProcessRoadmap steps={service.workingProcess} />
                </div>
              )}
            </div>

            <aside className="space-y-6 min-w-0">
              {service.relatedEquipment?.length > 0 && (
                <div className={panel}>
                  <h3 className="font-bold text-primary mb-4">Related Equipment</h3>
                  <div className="space-y-2">
                    {service.relatedEquipment.map((eq) => (
                      <Link key={eq._id} to={`/equipment/${eq.slug}`} className="flex items-center gap-3 rounded-xl p-2 -mx-2 hover:bg-background transition-colors">
                        <img src={resolveImageUrl(eq.image)} alt={eq.name} loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover bg-background" />
                        <div className="min-w-0">
                          <p className="font-semibold text-primary leading-snug">{eq.name}</p>
                          {eq.manufacturer && <p className="text-xs text-textmuted">{eq.manufacturer}</p>}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {service.benefits?.length > 0 && (
                <div className={panel}>
                  <h3 className="font-bold text-primary mb-4">Service Benefits</h3>
                  <ul className="space-y-3">
                    {service.benefits.map((b, i) => (
                      <li key={i} className="flex gap-3 text-textmuted">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {categoryGallery.length > 0 && (
                <div className={panel}>
                  <h3 className="font-bold text-primary mb-4">Related Gallery</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {categoryGallery.slice(0, 6).map((g) => (
                      <img key={g._id} src={resolveImageUrl(g.image)} alt={g.title} loading="lazy" className="aspect-square w-full rounded-lg object-cover bg-background" />
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-primary p-6 sm:p-8 text-white">
                <h3 className="text-lg font-bold">Need this service?</h3>
                <p className="mt-2 text-sm text-white/70">Get in touch with our team for a fast quotation.</p>
                <button type="button" onClick={openContactModal} className="btn-primary mt-5 w-full">Contact Us</button>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}