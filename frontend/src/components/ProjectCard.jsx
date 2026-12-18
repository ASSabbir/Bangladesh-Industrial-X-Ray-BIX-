import { Link } from "react-router-dom";
import { resolveImageUrl } from "../utils/resolveImageUrl";
import PageImage from "./PageImage";

export default function ProjectCard({ project }) {
  return (
    <Link
      to={`/completed-projects/${project._id}`}
      className="group flex flex-col h-full bg-white rounded-2xl border border-black/5 p-3 shadow-sm transition-shadow duration-300 hover:shadow-xl"
    >
      <div className="w-full aspect-[4/3] overflow-hidden rounded-xl">
        <PageImage
          src={project.images?.[0]}
          alt={project.projectName}
          label={project.projectName}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-col flex-1 px-2 pt-4 pb-2">
        <h3 className="text-lg font-bold text-primary leading-snug line-clamp-2">{project.projectName}</h3>
        {project.summary && <p className="mt-2 text-sm text-textmuted line-clamp-2">{project.summary}</p>}

        <div className="mt-auto pt-4">
          {project.clientName && (
            <div className="flex items-center gap-2 mb-3">
              {project.contractorLogo && (
                <img src={resolveImageUrl(project.contractorLogo)} alt={project.contractorName || ""} className="w-7 h-7 rounded-full object-cover shrink-0" />
              )}
              <span className="text-sm font-medium text-primary truncate">{project.clientName}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-black/10 pt-3 text-sm">
            <span className="text-textmuted truncate">
              {[project.workCategory, project.yearOfExecution].filter(Boolean).join(" · ")}
            </span>
            <span className="ml-auto shrink-0 font-semibold text-primary">View project →</span>
          </div>
        </div>
      </div>
    </Link>
  );
}