import PageHeader from "../components/PageHeader";
import PageTransition from "../components/PageTransition";
import img1 from "../assets/image/b4.webp";

import cert1 from "../assets/image/cert1.webp";
import cert2 from "../assets/image/cert2.webp";
import cert3 from "../assets/image/cert3.jpg";
import cert4 from "../assets/image/cert4.webp";
import cert5 from "../assets/image/cert5.webp";
import cert6 from "../assets/image/cert6.webp";
import cert7 from "../assets/image/cert7.webp";
import cert8 from "../assets/image/cert8.webp";

const CERTS = [
  { name: "ISO/IEC 17025:2017", issuer: "Bangladesh Accreditation Board", info: "Testing laboratory accreditation covering NDT methods.", thumb: cert1, link: "https://drive.google.com/file/d/1iUkIboyGBx_teUOCcpZckQQQYIJkHfbu/view" },
  { name: "ISO 9001:2015", issuer: "TUV Austria", info: "Quality management system.", thumb: cert2, link: "https://drive.google.com/file/d/1CvaxnZE3LDGY57GZdjWMvigcZ04bAlaD/view" },
  { name: "ISO 14001:2015", issuer: "TUV Austria", info: "Environmental management system.", thumb: cert3, link: "https://drive.google.com/file/d/1XqfYcgXCj4zQZ3aVshKtv_bcbTJGuuYs/view" },
  { name: "ISO 45001:2018", issuer: "TUV Austria", info: "Occupational health and safety management.", thumb: cert4, link: "https://drive.google.com/file/d/1SXsDc9RpOd08BEvWQ2UgfnmNoJS1-Skx/view" },
  { name: "Industrial Radiography", issuer: "Bangladesh Atomic Energy Regulatory Authority", info: "Licence for industrial radiography practices.", thumb: cert6, link: "https://drive.google.com/file/d/1LvT5ohVWpyDyOObnKfJjwRih0x4GcVWR/view" },
  { name: "Radioactive Material Transport", issuer: "Bangladesh Atomic Energy Regulatory Authority", info: "Licence to transport radioactive materials.", thumb: cert7, link: "https://drive.google.com/file/d/1LgO1JUSI3ikQfajxSN8DJH0OHV7MpbKm/view" },
  { name: "Import & Export (Class E)", issuer: "Bangladesh Atomic Energy Regulatory Authority", info: "Licence to import and export radiation equipment.", thumb: cert8, link: "https://drive.google.com/file/d/1gI2oBb0_ThoBB1Hcil0FD8w3J0lVs3pK/view" },
  { name: "BV Recognition", issuer: "Bureau Veritas", info: "NDT service provider for ocean-going ships.", thumb: cert5, link: "https://drive.google.com/file/d/14nFSIcxi07ToTUms9ym0uB9Brh74C7JJ/view" },
];

function CertificateCard({ name, issuer, info, thumb, link }) {
  return (
    <article className="flex flex-col bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden w-full sm:w-[calc(50%-14px)] lg:w-[calc(33.333%-18.67px)]">
      <div className="h-72 bg-gradient-to-b from-black/[0.03] to-black/[0.07] p-6 flex items-center justify-center">
        <img src={thumb} alt={`${name} certificate`} loading="lazy" className="max-h-full max-w-full object-contain shadow-md bg-white" />
      </div>

      <div className="flex flex-col flex-1 p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-textmuted/70">{issuer}</p>
        <h3 className="mt-2 text-lg font-bold text-primary leading-snug">{name}</h3>
        <p className="mt-2 text-sm text-textmuted leading-relaxed flex-1">{info}</p>

        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 block rounded-lg bg-primary text-white text-sm font-semibold py-3 text-center transition-opacity hover:opacity-90"
        >
          View certificate
        </a>
      </div>
    </article>
  );
}

export default function Certifications() {
  return (
    <PageTransition>
      <div>
        <PageHeader image={img1} eyebrow="Accreditation" title="Certifications & Licences" breadcrumb={[{ label: "Certifications" }]} />

        <section className="py-12 md:py-20 bg-background">
          <div className="container-page">
            <p className="max-w-3xl mx-auto text-center text-lg text-textmuted leading-relaxed">
              BIX is BAB accredited to ISO/IEC 17025:2017, certified to ISO 9001, ISO 14001 and ISO 45001,
              recognised by BV, DNV-GL and RINA, and licensed by BAERA for radiographic work.
            </p>

            <div className="mt-12 flex flex-wrap justify-center gap-7">
              {CERTS.map((cert) => (
                <CertificateCard key={cert.name} {...cert} />
              ))}
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}