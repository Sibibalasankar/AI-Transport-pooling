import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import aiPlanRaw from "../../AI_INTEGRATION_PLAN.md?raw";
import { useAuth } from "../auth/AuthContext";
import BrandMark from "../components/BrandMark";

interface TocItem {
  id: string;
  level: 2 | 3;
  text: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code className="docs-inline-code" key={i}>
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const href = linkMatch[2];
      const isExternal = href.startsWith("http");
      return isExternal ? (
        <a href={href} key={i} rel="noopener noreferrer" target="_blank">
          {linkMatch[1]}
        </a>
      ) : (
        <Link key={i} to={href}>
          {linkMatch[1]}
        </Link>
      );
    }
    return part;
  });
}

function extractToc(markdown: string): TocItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: TocItem[] = [];
  let inCode = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const h2 = /^##\s+(.+)$/.exec(line);
    if (h2) {
      items.push({ id: slugify(h2[1]), level: 2, text: h2[1].trim() });
      continue;
    }
    const h3 = /^###\s+(.+)$/.exec(line);
    if (h3) {
      items.push({ id: slugify(h3[1]), level: 3, text: h3[1].trim() });
    }
  }
  return items;
}

function MarkdownRenderer({ markdown }: { markdown: string }) {
  const lines = markdown.split(/\r?\n/);
  const nodes: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      nodes.push(
        <div className="docs-code-wrap" key={`code-${i}`}>
          {lang && <span className="docs-code-lang">{lang}</span>}
          <pre className="docs-code-block">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>,
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      nodes.push(<hr className="docs-hr" key={`hr-${i}`} />);
      i++;
      continue;
    }

    const h1 = /^#\s+(.+)$/.exec(trimmed);
    if (h1) {
      nodes.push(
        <h1 className="docs-h1" id={slugify(h1[1])} key={`h1-${i}`}>
          {renderInline(h1[1])}
        </h1>,
      );
      i++;
      continue;
    }

    const h2 = /^##\s+(.+)$/.exec(trimmed);
    if (h2) {
      nodes.push(
        <h2 className="docs-h2" id={slugify(h2[1])} key={`h2-${i}`}>
          {renderInline(h2[1])}
        </h2>,
      );
      i++;
      continue;
    }

    const h3 = /^###\s+(.+)$/.exec(trimmed);
    if (h3) {
      nodes.push(
        <h3 className="docs-h3" id={slugify(h3[1])} key={`h3-${i}`}>
          {renderInline(h3[1])}
        </h3>,
      );
      i++;
      continue;
    }

    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgMatch) {
      nodes.push(
        <figure className="docs-diagram-wrap" key={`img-${i}`}>
          <img alt={imgMatch[1]} className="docs-diagram" src={imgMatch[2]} />
          {imgMatch[1] && (
            <figcaption className="docs-diagram-caption">{imgMatch[1]}</figcaption>
          )}
        </figure>,
      );
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|?$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (row: string) =>
        row
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i].trim()));
        i++;
      }
      nodes.push(
        <div className="docs-table-wrap" key={`table-${i}`}>
          <table className="docs-table">
            <thead>
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx}>{renderInline(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>{renderInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      nodes.push(
        <ul className="docs-list" key={`ul-${i}`}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      nodes.push(
        <ol className="docs-list docs-list--ordered" key={`ol-${i}`}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|```|---+|[-*]\s|\d+\.\s|\|)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    nodes.push(
      <p className="docs-p" key={`p-${i}`}>
        {renderInline(paraLines.join(" "))}
      </p>,
    );
  }

  return <>{nodes}</>;
}

export default function DocsPage() {
  const { isAuthenticated } = useAuth();
  const toc = useMemo(() => extractToc(aiPlanRaw), []);

  return (
    <div className={isAuthenticated ? "page docs-page" : "landing-page docs-public-page"}>
      {!isAuthenticated && (
        <header className="landing-header">
          <Link className="brand" to="/" aria-label="Fieldfare home">
            <BrandMark />
            <span className="brand-docs-pill">Docs</span>
          </Link>
          <nav className="landing-nav" aria-label="Docs navigation">
            <Link to="/">Home</Link>
            <Link className="button button--quiet landing-sign-in" to="/login">
              Sign in
            </Link>
          </nav>
        </header>
      )}

      <div className="docs-shell">
        <aside className="docs-sidebar" aria-label="Documentation navigation">
          <p className="eyebrow">Developer Documentation</p>

          <div className="docs-toc">
            <span className="docs-toc-label">On this page</span>
            {toc.map((item) => (
              <a
                className={`docs-toc-link${item.level === 3 ? " docs-toc-link--sub" : ""}`}
                href={`#${item.id}`}
                key={item.id}
                onClick={(event) => {
                  event.preventDefault();
                  const target = document.getElementById(item.id);
                  if (target) {
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                    window.history.replaceState(null, "", `#${item.id}`);
                  }
                }}
              >
                {item.text}
              </a>
            ))}
          </div>

          <div className="docs-endpoints-card">
            <span className="docs-toc-label">Live AI Endpoints</span>
            <code>POST /api/ai/chat</code>
            <code>POST /api/ai/match</code>
            <code>POST /api/ai/suggest-price</code>
            <code>POST /api/ai/inspect-photo</code>
            <code>POST /api/ai/pooling-plan</code>
            <code>POST /api/ai/transcribe</code>
            <code>GET /api/ai/insights</code>
            <code>GET /api/ai/delay-alerts</code>
          </div>
        </aside>

        <article className="docs-article panel">
          <MarkdownRenderer markdown={aiPlanRaw} />
        </article>
      </div>
    </div>
  );
}
