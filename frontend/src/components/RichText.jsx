import { toHtml } from "../utils/richText";

export default function RichText({ text = "", className = "" }) {
  return <div className={`rich leading-relaxed ${className}`} dangerouslySetInnerHTML={{ __html: toHtml(text) }} />;
}
