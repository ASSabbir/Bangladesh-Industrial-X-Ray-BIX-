// Content follows the client's "Find your solution" document (Change - Find your solution).
// Flow: industry -> specialty -> method.
//  - INDUSTRIES[].specialties  = specialties offered in that industry
//  - INDUSTRIES[].exclude      = methods hidden for one specialty in that industry
//  - SPECIALTIES[].methods     = full method list of a specialty (before exclusions)
// To add/remove an option, edit only this file.

export const METHODS = {
  // ---- NDT Inspection & Examination ----
  radiography: {
    label: "Radiographic Testing (RT)",
    description:
      "X-ray or gamma ray (Ir-192) sources are used to view and assess the internal structure of an asset. RT is sensitive to corrosion, thickness changes, voids, cracks and density changes, finds both surface and sub-surface defects, and gives a permanent record of the inspection. BIX holds the largest number of pipeline X-ray crawlers in Bangladesh.",
  },
  ultrasonic: {
    label: "Ultrasonic Testing (UT)",
    description:
      "Ultrasonic waves travel through the material to check its properties, measure thickness and detect corrosion, erosion, flaws and cracks. UT finds surface and sub-surface defects and reports their size and shape.",
  },
  utg: {
    label: "Ultrasonic Thickness Gauge (UTG)",
    description:
      "Wall thickness measurement for corrosion monitoring and class surveys, widely used on ships, tankers, barges, pipelines and storage tanks, and on drilling tools and wire line equipment.",
  },
  mpi: {
    label: "Magnetic Particle Inspection (MPI)",
    description:
      "A quick, cost-effective method for surface and near-surface discontinuities. The ferromagnetic part is magnetized and dyed iron particles gather over any defect, which is then seen under proper lighting.",
  },
  dpt: {
    label: "Dye Penetrant Test (DPT)",
    description:
      "A low-cost method for surface-breaking discontinuities on smooth, non-porous surfaces. It handles complex shapes, and assets don't need to be dismantled or removed from the facility.",
  },
  visual: {
    label: "Visual Inspection (VT)",
    description:
      "A basic, cost-effective check of general integrity. It can be direct (naked eye) or indirect, using mirrors, cameras and borescopes.",
  },
  hardness: {
    label: "Hardness Testing",
    description:
      "Measures how well a material resists permanent deformation. It indicates strength, ductility and wear resistance, and shows whether heat treatment was carried out properly.",
  },
  metallurgical: {
    label: "Metallurgical Inspection",
    description:
      "On-site microstructure examination with a portable metallurgical microscope (100x to 800x), including in-situ metallography, used to judge material condition and remaining life.",
  },
  hydrostatic: {
    label: "Hydrostatic Pressure Test",
    description:
      "Pressure testing with water above operating pressure to confirm the strength and leak-tightness of piping, vessels and other pressure equipment.",
  },
  "vacuum-box": {
    label: "Vacuum Box Inspection",
    description:
      "Locates leaks in welds caused by through-thickness discontinuities. A vacuum box and compressor create a pressure difference, and detergent bubbles show where gas is leaking.",
  },

  // ---- Advanced NDT ----
  paut: {
    label: "Phased Array Ultrasonic Testing (PAUT)",
    description:
      "Computer-controlled, electronically steered ultrasonic beams detect cracks and flaws in welds and map corrosion. PAUT is fast, reduces false alarms, covers the weld volume with no dead zone, and gives a permanent record. BIX uses OmniScan SX, Prisma and Phascon instruments.",
  },
  tofd: {
    label: "Time of Flight Diffraction (TOFD)",
    description:
      "An advanced ultrasonic method to detect and size cracks and flaws in welds. It finds planar defects not perpendicular to the surface and gives accurate defect height with a high probability of detection.",
  },
  lrut: {
    label: "Long Range Ultrasonic Testing (LRUT)",
    description:
      "Remotely screens pipelines and piping for corrosion and cracking over long distances with minimal insulation removal, then pinpoints and characterizes length and depth.",
  },
  "digital-rt": {
    label: "Digital Radiography Testing (DRT)",
    description:
      "Digital detectors replace film, so images appear directly on screen with no developing chemicals. Compared with conventional radiography it offers shorter exposure times and higher-contrast images.",
  },
  pmi: {
    label: "Positive Material Identification (PMI)",
    description:
      "Identifies the grade and alloy composition of metal in vessels, piping, valves and pumps, so the wrong material doesn't end up in safety-critical plant.",
  },

  // ---- Heat Treatment ----
  pwht: {
    label: "Post Weld Heat Treatment (PWHT)",
    description:
      "Controlled heating after welding to relieve residual stresses, adjust strength and hardness, and reduce cracking risk. BIX runs resistance and induction PWHT machines from 2 to 36 channels with recorders and thermocouple attachment units.",
  },
  "internal-firing": {
    label: "Internal Firing PWHT",
    description:
      "Heat treatment of large vessels from the inside, using high-velocity gas burners, gas control trains with flame failure units and combustion air fans.",
  },

  // ---- Lifting Equipment Inspection ----
  "load-test": {
    label: "Load Test & Visual Inspection",
    description:
      "Examination and testing of lifting equipment and accessories to confirm they are fit for use under British or other international standards. It ranges from visual and NDT inspection to function and load testing.",
  },
  "thorough-exam": {
    label: "Report of Thorough Examination",
    description:
      "Once an item passes inspection a Report of Thorough Examination is issued. For unsafe equipment, BIX sends a detailed deficiency report and issues tests and certificates after repairs.",
  },

  // ---- Welding & Painting Inspection ----
  "wps-pqr": {
    label: "WPS & PQR Prepare / Review",
    description:
      "Preparation and review of welding procedure specifications (WPS) and procedure qualification records (PQR) against the applicable codes and standards, including witnessing of procedure qualification.",
  },
  wqt: {
    label: "Welder Qualification Test (WQT)",
    description:
      "Witnessing of welder qualification tests, so only welders who pass the required tests work on your project.",
  },
  "welding-inspection": {
    label: "Third-Party Welding Inspection",
    description:
      "Welding inspection by AWS Certified Welding Inspectors (CWI) as a third party or client representative, with independent inspection reports.",
  },
  "coating-thickness": {
    label: "Paint Coating Thickness Measurement",
    description:
      "Painting and coating inspection, including dry film thickness measurement, to confirm the coating is applied to project requirements and protects the asset in corrosive environments.",
  },

  // ---- In-Service Inspection ----
  api: {
    label: "API 510 / 570 / 580 / 653 … Inspection",
    description:
      "Certified inspectors for pressure vessels, piping and storage tanks in refining, petrochemical, oil and gas, and power facilities, supported by NDE Level II UT/MT/PT technicians and BGAS certified inspectors.",
  },
  rbi: {
    label: "Risk Based Inspection (RBI)",
    description:
      "Implementation of risk based inspection programs, plus turnaround management and day-to-day compliance inspections.",
  },
  psm: {
    label: "Process Safety Management (PSM)",
    description:
      "Process Safety Management programs and implementation, supported by experienced engineering personnel and AutoCAD services.",
  },
  "rla-ffs": {
    label: "Remaining Life Assessment (RLA) / Fit for Service (FFS)",
    description:
      "Engineering assessment of ageing equipment using inspection results such as thickness readings, in-situ metallography and visual checks, to judge whether it can stay in service and for how long. BIX has carried out remaining life assessments of LPG spheres and refinery process units.",
  },

  // ---- Rope Access Service ----
  "rope-ndt": {
    label: "Rope Access NDT Service",
    description:
      "NDT and inspection at height or in hard-to-reach places by IRATA certified technicians, with less interference to other work and shorter maintenance stops.",
  },
  "rope-lifting": {
    label: "Rope Access Lifting Equipment Inspection",
    description:
      "Inspection of lifting equipment in elevated locations using IRATA certified rope access teams.",
  },
  "rope-painting": {
    label: "Rope Access Painting & Coating Inspection",
    description:
      "Painting and coating inspection of tall structures and spheres without scaffolding, following the IRATA international code of practice.",
  },
};

export const SPECIALTIES = {
  ndt: {
    label: "NDT Inspection & Examination",
    description:
      "Radiography, ultrasonic, surface, pressure and leak testing carried out by qualified, certified teams. Test reports are issued in line with the applicable codes and standards.",
    methods: [
      "radiography", "ultrasonic", "utg", "mpi", "dpt", "visual",
      "hardness", "metallurgical", "hydrostatic", "vacuum-box",
    ],
  },
  advanced: {
    label: "Advanced NDT",
    description:
      "Phased array, TOFD, long range ultrasonics, digital radiography and material identification for faster, more detailed inspection.",
    methods: ["paut", "tofd", "lrut", "digital-rt", "pmi"],
  },
  heat: {
    label: "Heat Treatment",
    description:
      "Post weld heat treatment with a large fleet of automatic and manual PWHT machines, plus internal firing for large vessels.",
    methods: ["pwht", "internal-firing"],
  },
  lifting: {
    label: "Lifting Equipment Inspection",
    description:
      "Thorough examination and testing of lifting equipment so it is fit for use under British or other international standards.",
    methods: ["load-test", "thorough-exam"],
  },
  welding: {
    label: "Welding & Painting Inspection",
    description:
      "Procedure and welder qualification, third-party welding inspection and coating thickness measurement by certified inspectors.",
    methods: ["wps-pqr", "wqt", "welding-inspection", "coating-thickness"],
  },
  inservice: {
    label: "In-Service Inspection",
    description:
      "Certified inspectors and engineers for refining, petrochemical, oil and gas, and power facilities.",
    methods: ["api", "rbi", "psm", "rla-ffs"],
  },
  rope: {
    label: "Rope Access Service",
    description:
      "IRATA certified teams for work that traditional access can't reach, with lower cost and less interference with other activities.",
    methods: ["rope-ndt", "rope-lifting", "rope-painting"],
  },
};

const ALL_SPECIALTIES = ["ndt", "advanced", "heat", "lifting", "welding", "inservice", "rope"];

export const INDUSTRIES = [
  {
    id: "oil-gas",
    label: "Oil & Gas",
    specialties: ALL_SPECIALTIES,
  },
  {
    id: "pipelines",
    label: "Gas / Oil Pipe Line",
    specialties: ["ndt", "advanced", "welding", "inservice"],
    // client list: no Vacuum Box Inspection and no RLA / FFS for pipelines
    exclude: { ndt: ["vacuum-box"], inservice: ["rla-ffs"] },
  },
  {
    id: "power",
    label: "Power",
    specialties: ALL_SPECIALTIES,
  },
  {
    id: "fertilizer",
    label: "Fertilizer",
    specialties: ALL_SPECIALTIES,
  },
  {
    id: "lpg-refinery",
    label: "LPG & Refinery",
    specialties: ALL_SPECIALTIES,
  },
  {
    id: "marine",
    label: "Marine & Shipbuilding",
    specialties: ["ndt", "advanced", "heat", "welding"],
    // client list: Advanced NDT is only PAUT, TOFD and PMI for marine
    exclude: { advanced: ["lrut", "digital-rt"] },
  },
  {
    id: "drilling",
    label: "Drilling Rigs & Equipment",
    specialties: ["ndt", "lifting"],
  },
  {
    id: "infrastructure",
    label: "Infrastructure & Steel Structure",
    specialties: ["ndt", "advanced", "lifting", "welding", "rope"],
  },
];

// ---- helpers (components only use these) ----
const toOption = (id, obj) => ({ id, label: obj.label });

export const getIndustry = (id) => INDUSTRIES.find((i) => i.id === id) || null;

export const getSpecialtiesFor = (industryId) =>
  (getIndustry(industryId)?.specialties || []).map((id) => toOption(id, SPECIALTIES[id]));

// industryId is needed because some industries hide certain methods
export const getMethodsFor = (specialtyId, industryId) => {
  const hidden = getIndustry(industryId)?.exclude?.[specialtyId] || [];
  return (SPECIALTIES[specialtyId]?.methods || [])
    .filter((id) => !hidden.includes(id))
    .map((id) => toOption(id, METHODS[id]));
};

// True only when the whole chain is valid (guards against hand-edited URLs)
export const isValidSelection = (industry, specialty, method) => {
  const ind = getIndustry(industry);
  return (
    !!ind &&
    ind.specialties.includes(specialty) &&
    getMethodsFor(specialty, industry).some((m) => m.id === method)
  );
};