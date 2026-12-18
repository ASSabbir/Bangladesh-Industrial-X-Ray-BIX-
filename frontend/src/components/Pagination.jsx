export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap justify-center gap-2 mt-12">
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          aria-current={p === page ? "page" : undefined}
          className={`h-10 min-w-10 px-3 rounded-lg text-sm font-semibold ${
            p === page ? "bg-primary text-white" : "bg-white border border-black/10 text-primary"
          }`}
        >
          {p}
        </button>
      ))}
    </nav>
  );
}