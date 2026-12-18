import { useEffect, useRef } from "react";
import { toHtml, fromDom } from "../../utils/richText";

const TOOLS = [["B", "Bold", "bold"], ["I", "Italic", "italic"], ["Heading", "Heading", "formatBlock", "h3"], ["Normal", "Normal text", "formatBlock", "p"], ["• List", "Bullet list", "insertUnorderedList"], ["1. List", "Numbered list", "insertOrderedList"]];

export default function RichTextField({ label, value = "", onChange }) {
  const ref = useRef(null);
  // Fill once; rewriting on every keystroke would move the cursor.
  useEffect(() => { ref.current.innerHTML = toHtml(value); }, []);
  const save = () => onChange(fromDom(ref.current));
  const run = (command, arg) => { ref.current.focus(); document.execCommand(command, false, arg); save(); };
  return (
    <div>
      <span className="form-label">{label}</span>
      <div className="rounded-md border border-black/15 bg-white overflow-hidden focus-within:border-primary">
        <div className="flex flex-wrap gap-1 border-b border-black/10 bg-background p-1.5">
          {TOOLS.map(([text, title, command, arg]) => (
            <button key={title} type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={() => run(command, arg)} className="min-w-9 rounded px-2.5 py-1 text-sm font-semibold hover:bg-white">{text}</button>
          ))}
        </div>
        <div ref={ref} contentEditable role="textbox" aria-multiline="true" aria-label={label} onInput={save}
          onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
          className="rich min-h-36 max-h-80 overflow-y-auto px-4 py-2 outline-none" />
      </div>
    </div>
  );
}
