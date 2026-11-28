const normalizeCompany = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();

const GOOGLE_QUESTIONS = [
  "Tell me about yourself.",
  "Why do you want to work at Google?",
  "What are your strengths and weaknesses?",
  "Tell me about a time you faced a challenge at work and how you handled it.",
  "How do you handle feedback and criticism?",
  "Can you explain a complex technical concept in simple terms?",
  "Tell me about a time you worked on a team project. What was your role?",
  "How would you improve an existing Google product?",
  "Describe a time when you disagreed with a team member. How did you resolve it?",
  "What is your approach to learning new technologies?",
  "How would you design a URL shortening service like bit.ly?",
  "What happens when you enter a URL in a web browser?",
  "How do you work as part of a remote team?",
  "Tell me about a time you used data to solve a problem.",
  "What is your biggest achievement?",
  "What are your salary expectations?",
  "That’s the end of your Google phone interview. Do you have any questions?",
];

const AMAZON_QUESTIONS = [
  "Tell me about yourself.",
  "Why Amazon?",
  "What do you know about Amazon?",
  "Tell me about a time when you faced a difficult problem that had several possible solutions.",
  "Tell me about a time when you took the lead on a project.",
  "Tell me about a time when you made a mistake.",
  "Tell me about a time when you used data to develop a project plan or strategy.",
  "Tell me about a time when you went above and beyond to meet the needs of a customer.",
  "Give an example of when you invented something or improved a process.",
  "What are your strengths and weaknesses?",
  "Describe a time when you made a decision with incomplete information. How did you make the right decision?",
  "Tell me about a conflict you had at work and how you resolved it.",
  "Tell me about a time when you achieved great results with minimal resources.",
  "Tell me about a time when you refused to compromise on standards even though it was easier to do so.",
  "Tell me about a time when you went above and beyond for a customer.",
  "Why should we hire you?",
  "That’s the end of your Amazon phone interview. Do you have any questions?",
];

const MICROSOFT_QUESTIONS = [
  "Tell me about yourself?",
  "Why do you want to work at Microsoft?",
  "What do you think the top 3 qualities needed to work at Microsoft are?",
  "Tell me a time when you had to work with a difficult team member?",
  "How would you deal with external developers and contractors whilst working at Microsoft?",
  "Tell me about a product you think is marketed really well and why?",
  "Give me an example of a project you were involved in where your initial assumptions were incorrect?",
  "What’s your favorite Microsoft product and why?",
  "Tell me a time when you went above and beyond for a customer or a client?",
  "Describe a situation at work when you failed?",
  "What’s your biggest weakness?",
  "Where do you see yourself in five years’ time?",
  "Describe a time when you overcame a difficult challenge at work?",
  "Why should we give the job to you and what makes you the standout candidate?",
  "Which do you prefer, working as part of a team or on your own?",
  "Tell me a time when you experienced conflict with somebody at work?",
  "What would you do if you realized soon after starting working at Microsoft it wasn’t for you?",
  "In your opinion, what makes a good team?",
  "What will you dislike the most about working at Microsoft?",
  "What are your salary expectations in this Microsoft role?",
  "That’s the end of your Microsoft interview. Do you have any questions you’d like to ask us?",
];

const EXTRA_COMPANY_BANKS = {
  meta: [
    "Tell me about a technically complex system you built and the key architectural trade-offs you made.",
    "Why Meta, and which product or engineering area excites you most?",
    "Describe a time you shipped quickly under ambiguity and iterated based on real user feedback.",
    "How would you design News Feed ranking and real-time updates at billion-user scale?",
    "Tell me about a time you disagreed with a product or engineering decision. How did you resolve it?",
    "How do you debug a sudden latency regression in a distributed production service?",
    "Describe a project where your impact went beyond your direct code changes.",
    "What happens from the moment a user taps 'Like' to it updating across active clients?",
  ],
  apple: [
    "Why Apple, and what does engineering craft mean in your daily work?",
    "Tell me about a time you refused to compromise on quality or user experience.",
    "How do you profile and optimize memory usage and battery impact in client applications?",
    "Describe a tough bug that required digging across multiple layers of the stack.",
    "How do you design APIs and state management for offline-first synchronization?",
    "Tell me about a time you handled strict privacy or security constraints in a feature.",
    "Walk through a product you admire and how you would refine its technical architecture.",
    "Describe a situation where cross-team collaboration determined a launch's success.",
  ],
  netflix: [
    "What aspect of Netflix's Freedom & Responsibility culture resonates most with you?",
    "Tell me about a time you gave or received brutally candid feedback and what changed afterward.",
    "How would you design a global video streaming catalog with fault-tolerant regional failover?",
    "Describe a high-stakes production outage you resolved and how you prevented recurrence.",
    "How do you evaluate build vs. buy trade-offs for core infrastructure?",
    "Tell me about an unpopular technical call you championed with data.",
    "How do you design resilient microservices using circuit breakers, retries, and bulkheads?",
    "What is the biggest technical risk you took, and what did you learn?",
  ],
  flipkart: [
    "Tell me about yourself and a high-traffic feature or system you helped scale.",
    "How would you design an e-commerce checkout and inventory reservation flow for a flash sale?",
    "Explain database indexing, partitioning, and caching strategies for product search.",
    "Tell me about a time you solved a difficult performance bottleneck under tight deadlines.",
    "How do you handle idempotency and duplicate requests in payment or order pipelines?",
    "Describe a project where you collaborated across backend, frontend, and product teams.",
    "What is the difference between SQL and NoSQL databases, and when would you pick each?",
    "Why Flipkart, and what customer problem would you love to work on?",
  ],
  stripe: [
    "How do you design clean, backwards-compatible REST APIs for developer ergonomics?",
    "Explain how you guarantee idempotency and webhook reliability in payment processing.",
    "Tell me about a time you caught a subtle edge case before it impacted customers.",
    "How do you structure comprehensive integration tests and observability for critical workflows?",
    "Walk through debugging an intermittent timeout in a third-party service integration.",
    "Why Stripe, and what makes great developer tooling?",
    "Describe a refactor that significantly improved maintainability without disrupting active traffic.",
    "How would you design a rate-limiting service across multi-tenant API keys?",
  ],
  uber: [
    "How would you design a real-time driver location tracking and dispatch matching service?",
    "Tell me about a time you optimized a data-intensive workflow or reduced p99 latency.",
    "How do you handle geospatial indexing and high-frequency write throughput?",
    "Describe a time you had to balance speed of delivery against system reliability.",
    "How do you detect and mitigate cascading failures across dependent microservices?",
    "Walk through debugging a distributed race condition in stateful workflows.",
    "Why Uber, and which real-world logistics challenge interests you?",
    "Tell me about a metric you owned and moved significantly.",
  ],
  adobe: [
    "Tell me about a complex frontend or backend architecture you designed end-to-end.",
    "Why Adobe, and which creative or document cloud product inspires you?",
    "How do you optimize rendering performance for large documents or rich media in the browser?",
    "Explain how undo/redo command history or collaborative editing state works at scale.",
    "Describe a time you mentored peers or elevated engineering standards on your team.",
    "How do you approach accessibility, keyboard navigation, and cross-browser consistency?",
    "Explain memory leaks in JavaScript/browser runtimes and how you diagnose them.",
    "Tell me about a time requirements changed mid-project and how you adapted.",
  ],
  tcs: [
    "Tell me about yourself, your academic/project background, and key strengths.",
    "Explain the four pillars of Object-Oriented Programming with real-world examples.",
    "What is DBMS normalization (1NF, 2NF, 3NF), and why do primary and foreign keys matter?",
    "Explain the difference between an array, linked list, stack, and queue with use cases.",
    "Walk me through your main project: what was your individual contribution and hardest bug?",
    "What happens when you type a URL into a web browser?",
    "How do you handle tight client deadlines or learning an unfamiliar technology quickly?",
    "Why TCS, and are you open to collaborating across distributed enterprise teams?",
  ],
  infosys: [
    "Introduce yourself and walk through your strongest technical project.",
    "Explain the difference between abstract classes and interfaces in OOP.",
    "Write or explain the logic to check palindromes, anagrams, or find duplicates efficiently.",
    "What are ACID properties in databases, and why are transactions important?",
    "Differentiate between HTTP GET and POST, and explain status codes like 200, 401, 404, 500.",
    "Describe a challenge you faced in a team project and how you resolved it.",
    "Explain time complexity vs. space complexity with Big-O examples.",
    "Why Infosys, and where do you want to grow in your first year?",
  ],
  wipro: [
    "Tell me about yourself and why you are interested in this role at Wipro.",
    "Explain the software development lifecycle (SDLC) and Agile sprint ceremonies.",
    "What is the difference between process and thread? How does multithreading help?",
    "Explain SQL JOIN types (INNER, LEFT, RIGHT) with a simple scenario.",
    "Describe a difficult bug in your project and the exact steps you took to fix it.",
    "Explain inheritance and runtime polymorphism with a clear code example.",
    "How do you prioritize tasks when multiple assignments are due together?",
    "What do you know about Wipro's technology services and engineering culture?",
  ],
  accenture: [
    "Tell me about yourself and a project where technology solved a real user problem.",
    "How do you explain a technical concept or risk to a non-technical client stakeholder?",
    "Explain RESTful API principles and how client-server authentication works (JWT/sessions).",
    "What are common cloud computing models (IaaS, PaaS, SaaS) and when do teams use each?",
    "Tell me about a time a team member disagreed with you. How did you achieve alignment?",
    "How do you ensure code quality, testing, and documentation before delivery?",
    "What emerging technology (AI, cloud, automation) are you most excited to apply at Accenture?",
    "Describe a situation where you learned from constructive feedback.",
  ],
  goldman: [
    "Tell me about yourself and a high-precision system or quantitative problem you solved.",
    "How do you design low-latency, thread-safe data structures for concurrent workloads?",
    "Explain hash collisions, load factor resizing, and worst-case lookup complexity.",
    "How do you ensure data integrity, auditability, and fault tolerance in financial systems?",
    "Describe a time you caught a critical risk or edge case under pressure.",
    "Explain SQL indexing (B-tree) and how query planners avoid full table scans.",
    "Why Goldman Sachs Engineering, and how do you handle high-stakes deadlines?",
    "Walk through how TLS encryption secures network communication end-to-end.",
  ],
};

const getQuestionBank = (companyRaw) => {
  const company = normalizeCompany(companyRaw);
  if (!company) return null;

  if (company.includes("google")) return GOOGLE_QUESTIONS;
  if (company.includes("amazon")) return AMAZON_QUESTIONS;
  if (company.includes("microsoft") || company === "ms")
    return MICROSOFT_QUESTIONS;

  for (const [key, questions] of Object.entries(EXTRA_COMPANY_BANKS)) {
    if (company.includes(key)) return questions;
  }

  return null;
};

module.exports = {
  getQuestionBank,
};
