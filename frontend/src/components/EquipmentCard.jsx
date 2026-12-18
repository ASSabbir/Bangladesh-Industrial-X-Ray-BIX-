import { Link } from "react-router-dom";
import PageImage from "./PageImage";
import { plainText } from "../utils/richText";

export default function EquipmentCard({ item }) {
  return (
    <Link
      to={`/equipment/${item.slug}`}
      className="group flex flex-col h-full bg-white rounded-2xl border border-black/5 p-3 shadow-sm transition-shadow duration-300 hover:shadow-xl"
    >
      <div className="w-full aspect-square overflow-hidden rounded-xl">
        <PageImage
          src={item.image}
          alt={item.name}
          label={item.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-col flex-1 px-2 pt-4 pb-2">
        <h3 className="text-lg font-bold text-primary leading-snug line-clamp-2">{item.name}</h3>
        {item.manufacturer && <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-textmuted/60">{item.manufacturer}</p>}
        <p className="mt-2 text-sm text-textmuted line-clamp-2">{plainText(item.shortDescription)}</p>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-3 border-t border-black/10 pt-3 text-sm">
            <span className="text-textmuted">{item.quantity ? `Qty: ${item.quantity}` : ""}</span>
            <span className="ml-auto shrink-0 font-semibold text-primary">View details →</span>
          </div>
        </div>
      </div>
    </Link>
  );
}