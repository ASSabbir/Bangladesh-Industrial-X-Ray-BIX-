import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader";
import PageImage from "../components/PageImage";
import PageTransition from "../components/PageTransition";
import img1 from "../assets/image/b4.webp";
import PdfViewer from "../components/PdfViewer";
// thumbnails (keep your current images for the cards)
import cert1 from "../assets/image/cert1.webp";
import cert2 from "../assets/image/cert2.webp";
import cert3 from "../assets/image/cert3.jpg";
import cert4 from "../assets/image/cert4.webp";
import sample from "../assets/image/sample.webp";

// real certificates (PDF)
import iso17025 from "../assets/pdf/iso-17025.pdf";
import iso9001 from "../assets/pdf/iso-9001.pdf";
import iso14001 from "../assets/pdf/iso-14001.pdf";
import iso45001 from "../assets/pdf/iso-45001.pdf";
import bv from "../assets/pdf/bv-recognition.pdf";
import baeraRadiography from "../assets/pdf/baera-radiography.pdf";
import baeraTransport from "../assets/pdf/baera-transport.pdf";
import baeraImportExport from "../assets/pdf/baera-import-export.pdf";

const CERTS = [
  { name: "ISO/IEC 17025:2017 Accreditation", issuer: "BAB (Bangladesh Accreditation Board)", info: "Testing laboratory accreditation covering NDT methods.", thumb: cert1, pdf: iso17025 },
  { name: "ISO 9001:2015", issuer: "TUV Austria", info: "Quality Management System certification.", thumb: cert2, pdf: iso9001 },
  { name: "ISO 14001:2015", issuer: "TUV Austria", info: "Environmental Management System certification.", thumb: cert3, pdf: iso14001 },
  { name: "ISO 45001:2018", issuer: "TUV Austria", info: "Occupational Health & Safety Management certification.", thumb: cert4, pdf: iso45001 },
  { name: "BV Recognition Certificate", issuer: "Bureau Veritas", info: "Recognition as an NDT service provider on ocean-going ships.", thumb: sample, pdf: bv },
  { name: "BAERA Radiography Licence", issuer: "Bangladesh Atomic Energy Regulatory Authority", info: "Licensed for industrial radiography practices.", thumb: sample, pdf: baeraRadiography },
  { name: "Radioactive Material Transport Licence", issuer: "BAERA", info: "Licence for transport of radioactive materials.", thumb: sample, pdf: baeraTransport },
  { name: "Import/Export Licence (Radiation Equipment)", issuer: "BAERA", info: "Class-E import & export licence for radiation equipment.", thumb: sample, pdf: baeraImportExport },
];

export default function Certifications() {
  const [active, setActive] = useState(null);
  const [visible, setVisible] = useState(false);

  const open = (cert) => {
    setActive(cert);
    requestAnimationFrame(() => setVisible(true));
  };
  const close = () => {
    setVisible(false);
    setTimeout(() => setActive(null), 200);
  };

  // Close with the Escape key
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  return (
    <PageTransition>
      <div>
        <PageHeader image={img1} eyebrow="Accreditation" title="Certifications & Licences" breadcrumb={[{ label: "Certifications" }]} />
        <section className="py-16 bg-background">
          <div className="container-page">
            <p className="text-textmuted max-w-3xl mb-10">
              Bangladesh Industrial X-Ray is BAB Accredited as per ISO/IEC 17025:2017, and also ISO 9001:2015,
              ISO 14001:2015, ISO 45001:2018 certified, and endorsed by BV, DNV-GL and RINA for NDT services. BIX
              holds authority from the Bangladesh Atomic Energy Regulatory Authority (BAERA) to use radioactive
              isotopes and X-Ray equipment for radiographic test activities.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {CERTS.map((c) => (
                <div key={c.name} className="card shadow-none hover:shadow-none overflow-hidden text-center">
                  <div className="w-full h-48 sm:h-56 overflow-hidden">
                    <PageImage label={c.name} src={c.thumb} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-6">
                    <h3 className="font-semibold text-primary text-sm mb-1">{c.name}</h3>
                    <p className="text-xs text-textmuted mb-2">{c.issuer}</p>
                    <p className="text-xs text-textmuted mb-4">{c.info}</p>
                    <button onClick={() => open(c)} className="btn-outline-dark text-xs py-2 px-4">
                      View Certificate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {active && (
          <div
            className={`fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 transition-opacity duration-200 ${visible ? "opacity-100" : "opacity-0"}`}
            onClick={close}
          >
            <div
              className={`w-full max-w-5xl h-[90vh] flex flex-col transition-all duration-200 ${visible ? "opacity-100 scale-100" : "opacity-0 scale-95"}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-white rounded-lg overflow-hidden flex flex-col h-full">
                {/* Header */}
                <div className="shrink-0 p-4 flex items-center justify-between gap-4 border-b border-black/10">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary text-sm truncate">{active.name}</p>
                    <p className="text-xs text-textmuted truncate">{active.issuer}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <a href={active.pdf} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">
                      Open in new tab
                    </a>
                    <a href={active.pdf} download className="text-xs text-primary hover:underline">
                      Download
                    </a>
                    <button onClick={close} aria-label="Close" className="text-textmuted hover:text-primary text-xl leading-none">✕</button>
                  </div>
                </div>

                {/* PDF viewer */}
                <div className="flex-1 min-h-0 bg-black/5">
                  <PdfViewer src={active.pdf} title={active.name} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}