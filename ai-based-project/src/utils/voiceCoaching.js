// Persona profiles, answer frameworks, coaching templates, and delivery heuristics for Voice Interview

export const VOICE_PERSONAS = [
  {
    id: "sarah",
    name: "Sarah Chen",
    avatar: "SC",
    color: "#8b5cf6",
    style: "Technical",
    title: "Principal Engineer @ Meta",
    lang: "en-US",
    rate: 1.02,
    pitch: 1.04,
    voiceHint: /female|samantha|victoria|zira|aria|jenny|karen|google us english/i,
  },
  {
    id: "marcus",
    name: "Marcus Webb",
    avatar: "MW",
    color: "#06b6d4",
    style: "Executive",
    title: "Engineering Manager @ Google",
    lang: "en-US",
    rate: 0.96,
    pitch: 0.88,
    voiceHint: /male|daniel|david|alex|guy|mark|google uk english male/i,
  },
  {
    id: "priya",
    name: "Priya Sharma",
    avatar: "PS",
    color: "#10b981",
    style: "Structured",
    title: "Staff SDE @ Amazon",
    lang: "en-IN",
    rate: 1.0,
    pitch: 1.06,
    voiceHint: /female|neerja|priya|heera|raveena|samantha|aria/i,
  },
];

export const FILLER_WORDS = [
  "um",
  "uh",
  "like",
  "you know",
  "basically",
  "literally",
  "actually",
  "right",
];

export function normalizeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function appendUniqueTranscript(base, addition) {
  const b = normalizeText(base);
  const a = normalizeText(addition);
  if (!a) return b;
  if (!b) return a;
  if (b.toLowerCase().endsWith(a.toLowerCase())) return b;
  return `${b} ${a}`.trim();
}

export function countFillerWords(text) {
  const lower = String(text || "").toLowerCase();
  if (!lower.trim()) return 0;
  let total = 0;
  for (const filler of FILLER_WORDS) {
    const regex = new RegExp(`\\b${filler}\\b`, "g");
    const matches = lower.match(regex);
    if (matches) total += matches.length;
  }
  return total;
}

export function buildAnswerStructure(question) {
  const q = normalizeText(question);
  const qLower = q.toLowerCase();

  if (!q) {
    return {
      title: "Quick Structure",
      template:
        "1) 1-line summary\n" +
        "2) 2–3 supporting points\n" +
        "3) Example / evidence\n" +
        "4) Close with impact / learning",
    };
  }

  if (/tell\s+me\s+about\s+yourself/i.test(q)) {
    return {
      title: "Present – Past – Future",
      template:
        "Present: Role and core domain expertise.\n" +
        "Past: 1–2 measurable highlights and tech stack.\n" +
        "Future: Why this role and team excite you.\n" +
        "Close: Key strengths you bring on day one.",
    };
  }

  if (
    /^why\s+(google|amazon|microsoft)\b/i.test(q) ||
    (/\bwhy\b/.test(qLower) &&
      (qLower.includes("google") || qLower.includes("amazon") || qLower.includes("microsoft")))
  ) {
    return {
      title: "Why This Company (3 Pillars)",
      template:
        "1) Mission / Product: Specific product or scale challenge.\n" +
        "2) Role Fit: Where your past experience maps directly.\n" +
        "3) 90-Day Impact: Concrete value you can contribute early.",
    };
  }

  if (/strengths?.*weakness|weakness|strengths?/i.test(q)) {
    return {
      title: "Strengths & Growth Area",
      template:
        "Strength + Proof: Name strength backed by a metric/project.\n" +
        "Growth Area: Honest non-blocking habit.\n" +
        "Action & Progress: Steps taken and recent improvement.",
    };
  }

  if (/salary\s+expectations|compensation/i.test(qLower)) {
    return {
      title: "Compensation Framing",
      template:
        "1) Share market-researched range.\n" +
        "2) Anchor on total scope, growth, and impact.\n" +
        "3) Ask politely for the budgeted band for this level.",
    };
  }

  if (/do\s+you\s+have\s+any\s+questions\?|end\s+of\s+your/i.test(qLower)) {
    return {
      title: "Executive Questions to Ask",
      template:
        "1) What defines strong performance in the first 90 days?\n" +
        "2) What technical/product bottleneck is top priority right now?\n" +
        "3) How does the team measure success this quarter?",
    };
  }

  if (/improve\s+an\s+existing.*product/i.test(qLower)) {
    return {
      title: "Product Sense (User → Problem → Metric)",
      template:
        "1) Target user segment & core pain point.\n" +
        "2) North-star metric (retention, conversion, latency).\n" +
        "3) 1–2 concrete improvements + trade-offs & A/B rollout.",
    };
  }

  if (/design\s+a\s+.*(short|service|system|chat)|system\s+design/i.test(qLower)) {
    return {
      title: "System Design Flow",
      template:
        "1) Clarify functional & scale constraints (QPS, latency).\n" +
        "2) Core APIs & data model.\n" +
        "3) High-level architecture (cache, DB, queue, CDN).\n" +
        "4) Bottlenecks, scaling, reliability & trade-offs.",
    };
  }

  if (/what\s+happens\s+when\s+you\s+enter\s+a\s+url|web\s+browser/i.test(qLower)) {
    return {
      title: "Step-by-Step Lifecycle",
      template:
        "1) DNS resolution → IP\n" +
        "2) TCP + TLS handshake\n" +
        "3) HTTP request/response & caching/CDN\n" +
        "4) Browser parse (DOM/CSSOM) + layout + paint",
    };
  }

  if (
    /\btell me about a time\b|\bdescribe a time\b|\bdisagreed\b|\bconflict\b|\bteam\s+project\b|\bchallenge\b|\bfeedback\b|\bcriticism\b|\bremote\s+team\b|\bstakeholder\b|\bteammate\b/i.test(
      qLower
    )
  ) {
    return {
      title: "STAR + Quantified Result",
      template:
        "S (Situation): 1–2 lines of context.\n" +
        "T (Task): Your ownership & goal.\n" +
        "A (Action): 2–3 specific steps you drove.\n" +
        "R (Result): Quantified outcome & takeaway.",
    };
  }

  return {
    title: "Technical Clarity Framework",
    template:
      "1) One-sentence core definition.\n" +
      "2) How it works with a concrete example.\n" +
      "3) Edge cases, complexity, or trade-offs.\n" +
      "4) Quick closing takeaway.",
  };
}

export function buildAssistantHelp(question, company = "") {
  const q = normalizeText(question);
  const isBehavioral =
    /\btell me about a time\b|\bhandled\b|\bconflict\b|\bstakeholder\b|\bteammate\b|\bdisagree\b/i.test(q);

  if (
    normalizeText(company).toLowerCase().includes("microsoft") &&
    /tell\s+me\s+about\s+yourself/i.test(q)
  ) {
    return {
      approach:
        "Structure (60–90s): 1) Present role & core strengths → 2) Past measurable achievement → 3) Why Microsoft & immediate impact.",
      sampleAnswer:
        "I'm an engineer focused on building reliable, user-centric systems. Recently I led a critical performance initiative that cut API latency and improved team velocity under tight deadlines. Microsoft stands out to me for its engineering rigor and developer platform impact, and I'd love to bring strong ownership and collaborative execution to this team.",
      spokenText:
        "Keep it crisp: present role, one measurable achievement, and why Microsoft.",
    };
  }

  if (!q) {
    return {
      approach: "Use STAR: Situation, Task, Action, and measurable Result.",
      sampleAnswer:
        "I would structure this using STAR: brief context, what I owned, concrete actions I took, and the measurable result.",
      spokenText:
        "Use STAR: Situation, Task, Action, and Result with one concrete outcome.",
    };
  }

  if (isBehavioral) {
    return {
      approach:
        "STAR (60–90s): Brief context → What you owned → Alignment & trade-offs you drove → Quantified outcome.",
      sampleAnswer:
        "Situation: On a prior release, stakeholders had conflicting scope expectations mid-sprint. Task: Keep delivery on track while rebuilding alignment. Action: I held a focused review, surfaced engineering constraints with two clear trade-off options, and locked written acceptance criteria. Result: We shipped on schedule with zero post-release regressions.",
      spokenText:
        "Use STAR: briefly frame the situation, focus most of your time on the actions you drove, and finish with a measurable result.",
    };
  }

  return {
    approach:
      "Clarify constraints → Propose core architecture/solution → Discuss complexity & trade-offs → Validate edge cases.",
    sampleAnswer:
      "First I'd clarify scale and constraints, then outline the baseline solution, analyze time/space or latency trade-offs, and walk through failure modes and edge cases.",
    spokenText:
      "Start by clarifying constraints, outline your solution, and highlight key trade-offs and edge cases.",
  };
}
