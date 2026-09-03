// Markdown Lite renderer: **bold**, `code`, "- " bullet lists, line breaks.
// Also highlights @Mentions and #tags the way the dashboard card does.
// Input is escaped first, so the returned HTML is safe to inject.

function esc(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(line) {
  return line
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, '<code class="sc-md-code">$1</code>')
    .replace(/(^|\s)@([A-Za-z][\w.-]*(?: [A-Z][\w.-]*)?)/g, '$1<span class="sc-mention">@$2</span>')
    .replace(/(^|\s)#([a-z0-9][a-z0-9_-]*)/gi, '$1<span class="sc-tagin">#$2</span>');
}

export function renderMarkdownLite(text) {
  const lines = esc(text).split(/\r?\n/);
  let out = "";
  let inList = false;
  lines.forEach((raw) => {
    const line = raw.replace(/\s+$/, "");
    if (line.startsWith("- ")) {
      if (!inList) {
        out += '<ul class="sc-md-ul">';
        inList = true;
      }
      out += "<li>" + inline(line.slice(2)) + "</li>";
      return;
    }
    if (inList) {
      out += "</ul>";
      inList = false;
    }
    if (out && !out.endsWith("</ul>")) out += "<br>";
    out += inline(line);
  });
  if (inList) out += "</ul>";
  return out;
}

// Plain-text excerpt for compact board cards and the dashboard widget
export function plainExcerpt(text, max = 110) {
  const plain = String(text || "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^- /gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? plain.slice(0, max - 1) + "…" : plain;
}
