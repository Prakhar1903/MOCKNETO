import React from "react";

function renderFormattedInline(text) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function pickSectionStyle(heading) {
  const h = heading.toLowerCase();
  if (h.includes("strength")) {
    return { icon: "check_circle", accent: "text-emerald-400", border: "border-emerald-500/20" };
  }
  if (h.includes("improve") || h.includes("weak")) {
    return { icon: "trending_up", accent: "text-amber-400", border: "border-amber-500/20" };
  }
  if (h.includes("communication") || h.includes("tip")) {
    return { icon: "record_voice_over", accent: "text-cyan-400", border: "border-cyan-500/20" };
  }
  if (h.includes("next step") || h.includes("recommend")) {
    return { icon: "rocket_launch", accent: "text-violet-400", border: "border-violet-500/20" };
  }
  if (h.includes("sample") || h.includes("improved")) {
    return { icon: "auto_awesome", accent: "text-indigo-400", border: "border-indigo-500/20" };
  }
  return { icon: "analytics", accent: "text-primary", border: "border-white/10" };
}

function parseFeedbackSections(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const sections = [];
  let current = { title: "", items: [] };
  let scoreLine = "";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (!scoreLine && /^score\s*:\s*\d+\s*\/\s*\d+/i.test(line)) {
      scoreLine = line;
      continue;
    }

    const mdHeading = line.match(/^#{1,4}\s+(.+)$/);
    const colonHeading = !line.startsWith("-") && !line.startsWith("*") && line.match(/^([A-Za-z][A-Za-z0-9\s/&-]{2,40}):$/);

    if (mdHeading || colonHeading) {
      if (current.title || current.items.length > 0) {
        sections.push(current);
      }
      current = { title: (mdHeading?.[1] || colonHeading?.[1] || "").trim(), items: [] };
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    current.items.push({
      isBullet: Boolean(bulletMatch),
      text: bulletMatch ? bulletMatch[1].trim() : line,
    });
  }

  if (current.title || current.items.length > 0) {
    sections.push(current);
  }

  return { scoreLine, sections };
}

export function StructuredFeedback({ feedback }) {
  const { scoreLine, sections } = parseFeedbackSections(feedback);

  if (!sections.length && !scoreLine) {
    return <p className="text-sm text-foreground/70">No feedback generated yet.</p>;
  }

  return (
    <div className="space-y-4">
      {scoreLine && (
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/15 border border-primary/30 text-xs font-black uppercase tracking-wider text-primary">
          <span aria-hidden="true" className="material-symbols-outlined text-sm">
            grade
          </span>
          {scoreLine}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sections.map((sec, idx) => {
          const style = pickSectionStyle(sec.title);
          const isWide =
            sec.title.toLowerCase().includes("summary") ||
            sec.title.toLowerCase().includes("overview") ||
            sec.title.toLowerCase().includes("sample") ||
            sections.length === 1;

          return (
            <div
              key={`${sec.title}-${idx}`}
              className={`rounded-2xl bg-black/25 border ${style.border} p-5 ${
                isWide ? "md:col-span-2" : ""
              }`}
            >
              {sec.title && (
                <h3 className="text-xs font-black uppercase tracking-widest text-white/80 mb-3 flex items-center gap-2">
                  <span aria-hidden="true" className={`material-symbols-outlined text-base ${style.accent}`}>
                    {style.icon}
                  </span>
                  {sec.title}
                </h3>
              )}
              <ul className="space-y-2 text-sm text-white/75 leading-relaxed">
                {sec.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    {item.isBullet && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-white/40 mt-2 shrink-0"
                      />
                    )}
                    <span>{renderFormattedInline(item.text)}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default StructuredFeedback;
