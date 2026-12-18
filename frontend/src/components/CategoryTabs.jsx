export default function CategoryTabs({ tabs, active, onChange }) {
  return (
    <div className="flex flex-wrap justify-center gap-2 mb-10">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => onChange(tab)}
          aria-pressed={active === tab}
          className={`px-5 py-2 rounded-full text-sm font-semibold border transition-colors ${
            active === tab ? "bg-primary border-primary text-white" : "bg-white border-black/10 text-textmuted hover:border-primary/40"
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}