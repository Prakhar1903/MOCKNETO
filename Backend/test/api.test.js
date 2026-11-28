const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");
const mongoose = require("mongoose");
const app = require("../app");
const { evaluateSessionFeedbackFallback } = require("../ai/fallback");
const { getQuestionBank } = require("../ai/questionBank");
const { extractResumeSignals, generateResumeFallbackQuestions } = require("../ai/resumeQuestions");
const interviewService = require("../Services/InterviewService");

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test("GET /api/health returns status OK and database connection state", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.status, "OK");
  assert.ok(data.database === "Connected" || data.database === "Disconnected");
});

test("GET /api/nonexistent-route returns 404 AppError JSON", async () => {
  const res = await fetch(`${baseUrl}/api/nonexistent-route`);
  assert.strictEqual(res.status, 404);
  const data = await res.json();
  assert.strictEqual(data.status, "fail");
});

test("evaluateSessionFeedbackFallback separates Unanswered from Weak and uses proper grammar", () => {
  const result = evaluateSessionFeedbackFallback({
    qa: [
      {
        question: "Explain normalization in DBMS and why it matters.",
        answer:
          "Normalization organizes database tables to reduce redundancy and dependency anomalies, for example splitting repeating user attributes into related tables.",
      },
      { question: "Explain OOP pillars.", answer: "Short." },
      { question: "Unanswered question 1", answer: "" },
      { question: "Unanswered question 2", answer: "" },
    ],
  });
  assert.match(result.feedback, /\*\*Weak\*\*: 1/);
  assert.match(result.feedback, /\*\*Unanswered\*\*: 2/);
  assert.doesNotMatch(result.feedback, /\b1 [a-z-]+ questions\b/);
});

test("getQuestionBank returns curated questions for expanded companies", () => {
  for (const company of ["Google", "Amazon", "Microsoft", "Meta", "Flipkart", "TCS", "Infosys", "Stripe", "Goldman Sachs"]) {
    const bank = getQuestionBank(company);
    assert.ok(Array.isArray(bank) && bank.length >= 8, `Expected curated bank for ${company}`);
  }
  assert.strictEqual(getQuestionBank("UnknownStartupXYZ"), null);
});

test("extractResumeSignals and generateResumeFallbackQuestions extract CV skills and projects accurately", () => {
  const sampleCv = [
    "Prakhar Sharma",
    "Skills: React, Node.js, MongoDB, GraphQL",
    "Projects",
    "Mockneto: Built an AI interview preparation simulator using WebRTC and Express",
    "Experience",
    "Managed go to market rollout and reduced latency by 30 percent",
  ].join("\n");

  const signals = extractResumeSignals(sampleCv);
  assert.ok(signals.skills.includes("React"));
  assert.ok(signals.skills.includes("MongoDB"));
  assert.ok(!signals.skills.includes("Go"), "Should not match Go inside 'go to market'");
  assert.ok(signals.highlights.some((h) => /Mockneto/i.test(h)));

  const questions = generateResumeFallbackQuestions({
    resumeText: sampleCv,
    jobRole: "Full Stack Developer",
    level: "entry",
    count: 4,
  });
  assert.strictEqual(questions.length, 4);
  assert.ok(questions.some((q) => /Mockneto/i.test(q)));
  assert.ok(questions.some((q) => /React|MongoDB/i.test(q)));
});

test("interviewService.getQuestions prioritizes CV blending even with company, technical focus, or MBA track", async () => {
  const sampleCv = [
    "Skills: React, Node.js, PostgreSQL, Financial Modeling, SQL",
    "Projects",
    "Built real-time interview analytics dashboard using React and PostgreSQL for placement prep",
  ].join("\n");

  const googleWithCv = await interviewService.getQuestions({
    company: "Google",
    jobRole: "Software Engineer",
    focusArea: "technical",
    track: "tech",
    useResumeQuestions: true,
    resumeText: sampleCv,
  });
  assert.ok(["resume-hybrid", "resume-parsed-hybrid"].includes(googleWithCv.source));
  assert.strictEqual(googleWithCv.questions.length, 8);
  assert.ok(
    googleWithCv.questions.some((q) => /React|PostgreSQL|analytics dashboard/i.test(String(q?.question || q))),
    "Expected CV-grounded question in Google + technical interview"
  );

  const mbaWithCv = await interviewService.getQuestions({
    company: "",
    jobRole: "Product Manager",
    focusArea: "technical",
    track: "mba",
    mbaSpecialization: "marketing",
    useResumeQuestions: true,
    resumeText: sampleCv,
    count: 6,
  });
  assert.ok(["resume-hybrid", "resume-parsed-hybrid"].includes(mbaWithCv.source));
  assert.strictEqual(mbaWithCv.questions.length, 6);
  assert.ok(
    mbaWithCv.questions.some((q) => /Financial Modeling|SQL|analytics dashboard/i.test(String(q?.question || q))),
    "Expected CV-grounded question in MBA interview"
  );

  const googleWithoutCv = await interviewService.getQuestions({
    company: "Google",
    jobRole: "Software Engineer",
    focusArea: "technical",
    track: "tech",
    useResumeQuestions: false,
  });
  assert.strictEqual(googleWithoutCv.source, "bank");
});
