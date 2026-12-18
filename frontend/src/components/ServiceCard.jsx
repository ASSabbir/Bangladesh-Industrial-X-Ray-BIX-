import { Link } from "react-router-dom";
import PageImage from "./PageImage";
import { plainText } from "../utils/richText";

export default function ServiceCard({ service }) {
  return (
    <Link
      to={`/services/${service.slug}`}
      className="group flex flex-col h-full bg-white rounded-2xl border border-black/5 p-3 shadow-sm transition-shadow duration-300 hover:shadow-xl"
    >
      <div className="w-full aspect-[4/3] overflow-hidden rounded-xl">
        <PageImage
          src={service.image}
          alt={service.title}
          label={service.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-col flex-1 px-2 pt-4 pb-2">
        <h3 className="text-lg font-bold text-primary leading-snug line-clamp-2">{service.title}</h3>
        <p className="mt-2 text-sm text-textmuted line-clamp-3">{plainText(service.shortDescription)}</p>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-3 border-t border-black/10 pt-3 text-sm">
            <span className="text-textmuted truncate">{service.category}</span>
            <span className="ml-auto shrink-0 font-semibold text-primary">Learn more →</span>
          </div>
        </div>
      </div>
    </Link>
  );
}