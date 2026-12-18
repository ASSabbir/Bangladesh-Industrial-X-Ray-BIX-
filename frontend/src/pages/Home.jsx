import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import PageImage from "../components/PageImage";
import ServiceCard from "../components/ServiceCard";
import EquipmentCard from "../components/EquipmentCard";
import SectionHeading from "../components/SectionHeading";
import Loader from "../components/Loader";
import heroVideo from "../assets/video/0925-web.mp4";
import PartnersMarquee from "../components/PartnersMarquee";
import AboutPreview from "../components/AboutPreview";
import TestimonialsSlider from "../components/TestimonialsSlider";
import logo1 from "../assets/image/partners/1.webp";
import logo2 from "../assets/image/partners/2.webp";
import logo3 from "../assets/image/partners/3.webp";
import logo4 from "../assets/image/partners/4.webp";
import logo5 from "../assets/image/partners/5.webp";
import logo6 from "../assets/image/partners/6.webp";
import logo7 from "../assets/image/partners/7.webp";
import logo8 from "../assets/image/partners/8.webp";
import logo9 from "../assets/image/partners/9.webp";
import logo10 from "../assets/image/partners/10.webp";
import logo11 from "../assets/image/partners/11.webp";
import logo12 from "../assets/image/partners/12.webp";
import logo13 from "../assets/image/partners/13.webp";
import logo14 from "../assets/image/partners/14.webp";
import logo15 from "../assets/image/partners/15.webp";
import logo16 from "../assets/image/partners/16.webp";
import logo17 from "../assets/image/partners/17.webp";
import logo18 from "../assets/image/partners/18.webp";
import logo19 from "../assets/image/partners/19.webp";
import logo20 from "../assets/image/partners/20.webp";
import logo21 from "../assets/image/partners/21.webp";
import StatsCounter from "../components/StatsCounter";
import SolutionFinderForm from "../components/SolutionFinderForm";
import ExploreSolutions from "../components/Exploresolutions";
import HeroVideo from "../components/HeroVideo";

const CLIENT_LOGOS = [
  "Chevron",
  "Halliburton",
  "Schlumberger",
  "Weatherford",
  "Bashundhara Group",
  "BSRM",
  "United Group",
  "Western Marine Shipyard",
  "Khulna Shipyard",
  "L&T",
  "KAFCO",
  "Titas Gas",
  "BPDB",
  "GTCL",
];

const rowLeft = [
  logo1,
  logo2,
  logo3,
  logo4,
  logo5,
  logo6,
  logo7,
  logo8,
  logo9,
  logo10,
  logo11,
  logo12,
  logo13,
  logo14,
  logo15,
  logo16,
  logo17,
  logo18,
  logo19,
  logo20,
  logo21,
];
const TESTIMONIALS = [
  {
    quote:
      "BIX delivered radiography services on our pipeline project with excellent quality and full compliance to standards.",
    name: "Engr. Rafiqul Islam",
    role: "Project Manager, GTCL",
  },
  {
    quote:
      "Professional PWHT and NDT team — turnaround jobs completed on schedule every time.",
    name: "Md. Kamal Hossain",
    role: "QA/QC Head, KAFCO",
  },
  {
    quote:
      "Reliable ultrasonic thickness gauging service for our shipbuilding projects.",
    name: "S. M. Faruk",
    role: "Site Engineer, Western Marine Shipyard",
  },
];


const FAQS = [
  {
    q: "Why is NDT important for the industrial sector?",
    a: "Non-destructive testing (NDT) is important in the industrial sector because it evaluates the safety, quality, and integrity of materials, components, and structures without causing damage or rendering them unusable.",
  },
  {
    q: "Where is NDT used?",
    a: "NDT is widely used across multiple industries, including oil and gas (pipelines, storage tanks, pressure vessels, refineries, and offshore installations); power generation (boilers, turbines, and steam lines); petrochemical and fertilizer plants; shipbuilding and marine; and manufacturing and construction (welded structures, castings, forgings, and fabricated components).",
  },
  {
    q: "How often should we conduct NDT inspections on our equipment?",
    a: "Inspection frequency depends on several factors, including equipment criticality, operating conditions, regulatory requirements, manufacturer recommendations, and historical performance. High-risk equipment, such as pressure vessels, may require annual or semi-annual inspections, while less critical components may follow longer inspection cycles.",
  },
  {
    q: "Does NDT damage the material being inspected?",
    a: "No. NDT methods are designed to inspect materials without damaging them. However, some methods may require surface preparation, couplants, penetrants, or other inspection-related procedures.",
  },
  {
    q: "Can NDT detect all types of defects?",
    a: "While NDT is highly effective, no single method can detect every possible type of defect. Comprehensive inspection programs often combine multiple complementary techniques. For example, liquid penetrant testing detects surface-breaking cracks but cannot identify internal defects that radiographic or ultrasonic testing can reveal. BIX applies the appropriate inspection methods to identify defects based on specific equipment and operating conditions.",
  },
  {
    q: "Which NDT method is best for weld inspection?",
    a: "There is no single best method for every weld. Radiographic Testing (RT) and Ultrasonic Testing (UT/PAUT) are commonly used to examine internal weld discontinuities, while Magnetic Particle Testing (MT) and Liquid Penetrant Testing (PT) identify surface-breaking defects. Method selection depends on applicable codes, acceptance criteria, material, and inspection requirements.",
  },
  {
    q: "Can NDT determine whether equipment is safe to operate?",
    a: "NDT provides important information about material condition and discontinuities, but it does not independently guarantee fitness for service. Inspection findings may need to be evaluated against engineering criteria, operating conditions, and applicable fitness-for-service requirements.",
  },
  {
    q: "What qualifications should NDT technicians have?",
    a: "Reputable NDT technicians should hold certifications relevant to their inspection methods, typically following standards such as ASNT SNT-TC-1A, ISO 9712, or equivalent. Certification levels (Level I, II, and III) indicate different levels of competence and responsibility. At BIX, technicians maintain relevant certifications and undergo regular training to stay updated with industry standards and technologies.",
  },
  {
    q: "What is ISO/IEC 17025, and why is it important for NDT?",
    a: "ISO/IEC 17025:2017 is the international standard specifying general requirements for the competence, impartiality, and consistent operation of testing and calibration laboratories. In the NDT industry, it helps demonstrate that testing activities are performed by competent personnel using appropriate methods, suitable equipment, controlled procedures, and reliable reporting systems.",
  },
  {
    q: "Is BIX internationally accredited?",
    a: "Yes. BIX is an ISO/IEC 17025:2017 BAB-accredited company. It is also certified to ISO 9001:2015, ISO 14001:2015, and ISO 45001:2018 standards, and is endorsed by BV for marine NDT services.",
  },
  {
    q: "How can I request a service quotation?",
    a: "You can request a quotation through the Contact page form, call +880 1712 519 316 (CEO), or contact +880 1963 622 600 (Manager). Our team will assist you with your requirements.",
  },
];


export default function Home() {
  const [services, setServices] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [sRes, eRes] = await Promise.all([
          api.get("/services"),
          api.get("/equipment"),
        ]);
        setServices(sRes.data.data.slice(0, 6));
        setEquipment(eRes.data.data.slice(0, 8));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative md:h-full overflow-hidden flex items-center ">
        {/* Background Video */}
        <video
          className="absolute inset-0 w-full h-full object-cover"
          src={heroVideo}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />

        {/* Dark Overlay */}
        <div className="absolute inset-0 bg-black/30" />

        {/* Optional gradient for better text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/40 to-black/70" />

        {/* Hero Content */}
        <div className="container-page relative z-10 w-full py-20 sm:py-24 md:py-32 lg:py-36 text-center px-4 sm:px-6">
          {/* Badge */}
          <span className="inline-block bg-accent/90 text-white text-[10px] sm:text-xs md:text-sm font-bold px-3 sm:px-4 py-1.5 sm:py-2 rounded-full mb-5 sm:mb-6 tracking-wide uppercase">
            ISO/IEC 17025:2017 BAB Accredited
          </span>

          {/* Heading */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold leading-tight mb-4 sm:mb-5 max-w-5xl mx-auto text-white">
            Bangladesh Industrial X-Ray
          </h1>

          {/* Description */}
          <p className="text-sm sm:text-base md:text-lg lg:text-xl text-white/75 leading-relaxed max-w-xl sm:max-w-2xl lg:max-w-3xl mx-auto mb-7 sm:mb-8 px-2">
            Banner	Trusted NDT & Industrial Inspection partner since 1995 — Radiography, Ultrasonic, PAUT, PMI, Lifting Equipment and Rope Access services across Bangladesh.	Trusted NDT & Industrial Inspection Partner since 1995 — RT, UT, PAUT, MPI, DPT, PMI, RLA/FFS and Industrial Rope Access Inspection Services across Bangladesh.
          </p>

          {/* <StatsCounter /> */}

          {/* CTA */}
          {/* <Link
            to="/contact"
            className="mt-12 btn-primary inline-flex items-center justify-center px-6 sm:px-8 py-3 sm:py-3.5 text-sm sm:text-base"
          >
            Get a Quote
          </Link> */}
        </div>
      </section>


      <PartnersMarquee></PartnersMarquee>


      {/* Services preview */}
      <section className="py-20 bg-background">
        <div className="container-page">
          <SectionHeading
            eyebrow="What We Do"
            title="Our Services"
            subtitle="Comprehensive NDT and Industrial Inspection Services performed by Certified & Experienced Professionals."
          />
          {loading ? (
            <Loader />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.map((s) => (
                <ServiceCard key={s._id} service={s} />
              ))}
            </div>
          )}
          <div className="text-center mt-10">
            <Link to="/services" className="btn-outline-dark">
              View All Services
            </Link>
          </div>
        </div>
      </section>
      <ExploreSolutions></ExploreSolutions>

      <AboutPreview></AboutPreview>

      {/* Equipment preview */}
      <section className="py-20 bg-white">
        <div className="container-page">
          <SectionHeading
            eyebrow="Our Fleet"
            title="Major Inspection Equipment"
          />
          {!loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {equipment.map((e) => (
                <EquipmentCard key={e._id} item={e} />
              ))}
            </div>
          )}
          <div className="text-center mt-10">
            <Link to="/equipment" className="btn-outline-dark">
              View All Equipment
            </Link>
          </div>
        </div>
      </section>
      <div className="bg-primary">
        <div className="container-page py-16 ">
          <h1 className="text-4xl font-semibold text-white mb-2">Find your solution</h1>
          <h1 className="text-white mb-12">Whatever the challenge, we have the depth of expertise and breadth of solutions to deliver certainty.</h1>
          <SolutionFinderForm />
        </div>
      </div>
      {/* Testimonials */}
      <TestimonialsSlider></TestimonialsSlider>

      {/* Mission / Vision band */}
      <section className="py-16 bg-primary text-white">
        <div className="container-page grid grid-cols-1 md:grid-cols-2 gap-10">
          <div>
            <p className="section-eyebrow text-red-400">Mission</p>
            <h3 className="text-2xl font-bold mb-3">Our Mission</h3>
            <p className="text-white/70 text-sm leading-relaxed">
              To meet customer's satisfaction by rendering services maintaining
              all requisite safety, norms & standards utilizing
              technology-driven skilled resources to ensure QA & QC of
              industrial products through world-class NDT and allied methods.
            </p>
          </div>
          <div>
            <p className="section-eyebrow text-red-400">Vision</p>
            <h3 className="text-2xl font-bold mb-3">Our Vision</h3>
            <p className="text-white/70 text-sm leading-relaxed">
              To become leaders in the specialized field of Non-destructive
              Testing, Material Testing and related quality services, ensuring
              safe working environments through innovation and state-of-the-art
              technology.
            </p>
          </div>
        </div>
      </section>



      {/* Clients */}
      <section className="py-16 bg-white">
        <div className="container-page">
          <SectionHeading eyebrow="Trusted By" title="Our Regular Clients" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-4">
            {rowLeft.map((c, i) => (
              <div
                key={i}
                className="h p-4 rounded-md bg-background border border-black/5 flex items-center justify-center text-xs font-semibold text-textmuted text-center px-2"
              >
                <img src={c} alt="" className="h-12" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 bg-background ">
        <div className="container-page">
          <SectionHeading
            eyebrow="Have Questions?"
            title="Frequently Asked Questions"
          />
          <div className="divide-y divide-black/10 border-t border-b border-black/10">
            {FAQS.map((f, i) => (
              <div key={i}>
                <button
                  className="w-full flex items-center justify-between py-4 text-left font-medium text-primary"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  {f.q}
                  <span className="text-accent">
                    {openFaq === i ? "−" : "+"}
                  </span>
                </button>
                {openFaq === i && (
                  <p className="pb-4 text-sm text-textmuted">{f.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
