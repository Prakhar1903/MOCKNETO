const SKILL_CATALOG = [
  // Frontend & Mobile
  { label: "React", pattern: /\bReact(?:\.js|JS)?\b(?!\s+Native)/i, domain: "tech" },
  { label: "React Native", pattern: /\bReact\s+Native\b/i, domain: "tech" },
  { label: "Next.js", pattern: /\bNext(?:\.js|JS)?\b/i, domain: "tech" },
  { label: "TypeScript", pattern: /\bTypeScript\b/i, domain: "tech" },
  { label: "JavaScript", pattern: /\bJavaScript\b/i, domain: "tech" },
  { label: "Angular", pattern: /\bAngular\b/i, domain: "tech" },
  { label: "Vue.js", pattern: /\bVue(?:\.js|JS)?\b/i, domain: "tech" },
  { label: "Tailwind CSS", pattern: /\bTailwind(?:\s*CSS)?\b/i, domain: "tech" },
  { label: "Flutter", pattern: /\bFlutter\b/i, domain: "tech" },
  { label: "Three.js", pattern: /\bThree(?:\.js|JS)?\b/i, domain: "tech" },
  // Backend & Systems
  { label: "Node.js", pattern: /\bNode(?:\.js|JS)?\b/i, domain: "tech" },
  { label: "Express", pattern: /\bExpress(?:\.js|JS)?\b/i, domain: "tech" },
  { label: "Python", pattern: /\bPython\b/i, domain: "tech" },
  { label: "Django", pattern: /\bDjango\b/i, domain: "tech" },
  { label: "FastAPI", pattern: /\bFastAPI\b/i, domain: "tech" },
  { label: "Flask", pattern: /\bFlask\b/i, domain: "tech" },
  { label: "Java", pattern: /\bJava\b(?!Script)/i, domain: "tech" },
  { label: "Spring Boot", pattern: /\bSpring\s*Boot\b/i, domain: "tech" },
  { label: "C++", pattern: /(?:^|[\s,;/|(])C\+\+(?=$|[\s,;)/|.])/i, domain: "tech" },
  { label: "Go", pattern: /\b(?:Golang|Go(?=\s*[,/|·(]|\s+programming|\s+backend|\s+services))\b/, domain: "tech" },
  { label: "REST APIs", pattern: /\bREST(?:\s*APIs?|ful)?\b/i, domain: "tech" },
  { label: "GraphQL", pattern: /\bGraphQL\b/i, domain: "tech" },
  { label: "Microservices", pattern: /\bMicroservices?\b/i, domain: "tech" },
  { label: "WebSockets", pattern: /\bWebSockets?\b/i, domain: "tech" },
  { label: "WebRTC", pattern: /\bWebRTC\b/i, domain: "tech" },
  // Data, Cloud & AI
  { label: "MongoDB", pattern: /\bMongoDB\b/i, domain: "tech" },
  { label: "PostgreSQL", pattern: /\bPostgreSQL|Postgres\b/i, domain: "tech" },
  { label: "MySQL", pattern: /\bMySQL\b/i, domain: "tech" },
  { label: "Redis", pattern: /\bRedis\b/i, domain: "tech" },
  { label: "SQL", pattern: /\bSQL\b/i, domain: "both" },
  { label: "Docker", pattern: /\bDocker\b/i, domain: "tech" },
  { label: "Kubernetes", pattern: /\bKubernetes|K8s\b/i, domain: "tech" },
  { label: "AWS", pattern: /\bAWS|Amazon Web Services\b/i, domain: "tech" },
  { label: "GCP", pattern: /\bGCP|Google Cloud\b/i, domain: "tech" },
  { label: "Azure", pattern: /\bAzure\b/i, domain: "tech" },
  { label: "CI/CD", pattern: /\bCI\s*\/\s*CD\b/i, domain: "tech" },
  { label: "TensorFlow", pattern: /\bTensorFlow\b/i, domain: "tech" },
  { label: "PyTorch", pattern: /\bPyTorch\b/i, domain: "tech" },
  { label: "Generative AI / LLMs", pattern: /\b(?:LLM|LLMs|LangChain|RAG|OpenAI|Gemini|Generative AI)\b/i, domain: "tech" },
  // MBA, Product & Business Analytics
  { label: "Product Management", pattern: /\bProduct Management|Product Strategy|Roadmap\b/i, domain: "mba" },
  { label: "Go-To-Market (GTM)", pattern: /\bGo[-\s]?To[-\s]?Market|GTM\b/i, domain: "mba" },
  { label: "Financial Modeling", pattern: /\bFinancial Modeling|Valuation|DCF\b/i, domain: "mba" },
  { label: "Power BI", pattern: /\bPower\s*BI\b/i, domain: "both" },
  { label: "Tableau", pattern: /\bTableau\b/i, domain: "both" },
  { label: "Excel", pattern: /\b(?:Microsoft\s*)?Excel\b/i, domain: "mba" },
  { label: "Google Analytics", pattern: /\bGoogle Analytics|GA4\b/i, domain: "mba" },
  { label: "SEO / Performance Marketing", pattern: /\bSEO|SEM|Performance Marketing\b/i, domain: "mba" },
  { label: "Market Research", pattern: /\bMarket Research|Competitive Analysis\b/i, domain: "mba" },
  { label: "Supply Chain & Operations", pattern: /\bSupply Chain|Six Sigma|Operations Management\b/i, domain: "mba" },
  { label: "CRM / Salesforce", pattern: /\bSalesforce|HubSpot|CRM\b/i, domain: "mba" },
  { label: "Agile / Scrum", pattern: /\bAgile|Scrum\b/i, domain: "both" },
];

const HIGHLIGHT_VERBS =
  /^(?:built|developed|designed|implemented|engineered|created|led|managed|optimized|architected|launched|automated|deployed|spearheaded|analyzed|increased|reduced|delivered|migrated|scaled)\b/i;

const SECTION_START =
  /^(?:projects?|academic projects?|personal projects?|key projects?|experience|work experience|internships?|employment|leadership)\b/i;

const SECTION_STOP =
  /^(?:education|certifications?|awards?|honors?|languages?|hobbies|interests|references|declaration|summary|objective)\b/i;

const NOISE_LINE =
  /\b(?:cgpa|gpa|b\.tech|b\.e\.|m\.tech|mba|bachelor|master|university|college|institute|high school|percentage|curriculum vitae|resume)\b/i;

const sanitizeLine = (line) =>
  String(line || "")
    .replace(/^[•▪◦●○\-–—*]+\s*/, "")
    .replace(/\S+@\S+\.\S+/g, "")
    .replace(/https?:\/\/\S+|(?:www\.|github\.com\/|linkedin\.com\/)\S+/gi, "")
    .replace(/\(?\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\.?\s*20\d{2}\s*[-–—to]+\s*(?:present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?\.?\s*20\d{2})\)?/gi, "")
    .replace(/\s+/g, " ")
    .trim();

const clipAtWord = (text, maxLen = 78) => {
  const clean = String(text || "").trim().replace(/[.,;:|\-–—]+$/, "");
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:|\-–—]+$/, "").trim();
};

const looksLikeSkillsHeader = (line) =>
  /^(?:technical\s+)?(?:skills?|technologies|tech stack|tools|frameworks|core competencies)\s*:/i.test(line);

const extractExplicitSkills = (lines) => {
  const tokens = [];
  for (const raw of lines) {
    if (!looksLikeSkillsHeader(raw)) continue;
    const afterColon = raw.split(":").slice(1).join(":");
    for (const part of afterColon.split(/[,|•/]+/)) {
      const token = part.replace(/[()]/g, "").trim();
      if (token.length >= 2 && token.length <= 26 && !/^(?:and|etc|tools|basic|basics|other)$/i.test(token)) {
        tokens.push(token);
      }
    }
  }
  return tokens;
};

/**
 * Extracts normalized skill labels and concrete project/experience snippets
 * from raw CV text for offline or fallback question personalization.
 */
const extractResumeSignals = (resumeText) => {
  const normalizedText = String(resumeText || "").replace(/\r\n/g, "\n");
  const rawLines = normalizedText
    .split("\n")
    .map(sanitizeLine)
    .filter(Boolean);

  const matchedSkills = [];
  const seenSkillKeys = new Set();

  const addSkill = (label, domain = "tech") => {
    const key = label.toLowerCase();
    // Avoid adding generic SQL if MySQL/PostgreSQL is already matched unless needed later
    if (seenSkillKeys.has(key)) return;
    seenSkillKeys.add(key);
    matchedSkills.push({ label, domain });
  };

  for (const item of SKILL_CATALOG) {
    if (item.pattern.test(normalizedText)) {
      addSkill(item.label, item.domain);
    }
  }

  for (const token of extractExplicitSkills(rawLines)) {
    const lower = token.toLowerCase();
    const alreadyCovered = matchedSkills.some(
      (s) => s.label.toLowerCase() === lower || s.label.toLowerCase().includes(lower)
    );
    if (!alreadyCovered) {
      addSkill(token, "custom");
    }
  }

  const highlights = [];
  const seenHighlights = new Set();
  let inRelevantSection = false;

  for (const line of rawLines) {
    if (SECTION_START.test(line) && line.length < 40) {
      inRelevantSection = true;
      continue;
    }
    if (SECTION_STOP.test(line) && line.length < 40) {
      inRelevantSection = false;
      continue;
    }
    if (looksLikeSkillsHeader(line) || NOISE_LINE.test(line)) continue;
    if (line.length < 18) continue;

    const isAction = HIGHLIGHT_VERBS.test(line);
    const isProjectTitle =
      inRelevantSection && (line.includes(":") || line.includes("|") || line.includes("—"));
    if (!isAction && !isProjectTitle && !(inRelevantSection && line.length >= 26)) continue;

    const snippet = clipAtWord(line, 76);
    if (snippet.length < 18) continue;
    const key = snippet.toLowerCase();
    if (seenHighlights.has(key)) continue;
    seenHighlights.add(key);
    highlights.push(snippet);
    if (highlights.length >= 4) break;
  }

  return {
    skills: matchedSkills.map((s) => s.label).slice(0, 8),
    mbaSkills: matchedSkills.filter((s) => s.domain === "mba" || s.domain === "both").map((s) => s.label),
    highlights,
  };
};

/**
 * Deterministically builds resume-grounded interview questions when AI generation
 * is unavailable, using parsed skills and project/experience highlights.
 */
const generateResumeFallbackQuestions = ({
  resumeText,
  jobRole = "Software Engineer",
  level = "mid",
  track = "tech",
  focusArea = "technical",
  count = 4,
}) => {
  const safeCount = Math.max(1, Math.min(10, Number(count) || 4));
  const { skills, mbaSkills, highlights } = extractResumeSignals(resumeText);
  const isMba = String(track || "").toLowerCase() === "mba";
  const orderedSkills = isMba && mbaSkills.length
    ? [...mbaSkills, ...skills.filter((s) => !mbaSkills.includes(s))]
    : skills;

  const questions = [];
  const pushUnique = (q) => {
    const clean = String(q || "").trim();
    if (!clean || questions.includes(clean)) return;
    questions.push(clean);
  };

  if (highlights[0]) {
    pushUnique(
      `Your CV mentions: "${highlights[0]}". Walk me through your specific role, the key decisions you made, and how you measured the outcome.`
    );
  }

  if (orderedSkills.length >= 2) {
    pushUnique(
      `Your resume highlights ${orderedSkills[0]} and ${orderedSkills[1]}. How did you connect or apply them together in a project, and what edge cases did you handle?`
    );
  } else if (orderedSkills[0]) {
    pushUnique(
      isMba
        ? `Your CV lists ${orderedSkills[0]}. Walk me through a project or business scenario where applying ${orderedSkills[0]} changed your recommendation or metric.`
        : `Your CV highlights ${orderedSkills[0]}. What non-obvious bottleneck, bug, or trade-off did you solve while building with ${orderedSkills[0]}?`
    );
  }

  if (highlights[1]) {
    pushUnique(
      `Regarding "${highlights[1]}" on your CV — what was the hardest technical or execution challenge you ran into, and how would you improve it today?`
    );
  }

  if (orderedSkills[2]) {
    pushUnique(
      isMba
        ? `I see ${orderedSkills[2]} on your CV. How did you use it to back up stakeholder recommendations with concrete numbers?`
        : `You mention ${orderedSkills[2]} on your CV. When would you choose ${orderedSkills[2]} over alternatives based on your project experience?`
    );
  }

  if (highlights[2]) {
    pushUnique(
      `Looking at "${highlights[2]}" from your resume, how did you test, validate, or ensure reliability before shipping?`
    );
  }

  if (orderedSkills[3]) {
    pushUnique(
      `Your CV includes ${orderedSkills[3]}. Describe the architecture or workflow decisions you made around ${orderedSkills[3]} in your work.`
    );
  }

  if (orderedSkills[0] && orderedSkills.length >= 2) {
    pushUnique(
      isMba
        ? `Focusing on ${orderedSkills[0]} from your resume, walk me through the KPIs you tracked and any trade-offs you balanced.`
        : `Thinking about ${orderedSkills[0]} on your CV, how did you handle performance, debugging, or scalability in production or project work?`
    );
  }

  const anchorPrompts = [
    `Which project or accomplishment on your CV best prepares you for this ${level} ${jobRole} (${focusArea}) interview, and why?`,
    `Pick one initiative from your resume where requirements changed mid-way — how did you adapt and still deliver results?`,
    `Looking across the projects on your CV, what concrete impact metric are you proudest of and what trade-off did it require?`,
  ];

  for (const fallback of anchorPrompts) {
    if (questions.length >= safeCount) break;
    pushUnique(fallback);
  }

  return questions.slice(0, safeCount);
};

module.exports = {
  extractResumeSignals,
  generateResumeFallbackQuestions,
};
