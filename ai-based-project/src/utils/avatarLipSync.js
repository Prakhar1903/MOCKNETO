// Phoneme-to-Oculus-Viseme engine for real-time Web Speech API lip-sync

export const OCULUS_VISEMES = [
  "viseme_sil",
  "viseme_PP",
  "viseme_FF",
  "viseme_TH",
  "viseme_DD",
  "viseme_kk",
  "viseme_CH",
  "viseme_SS",
  "viseme_nn",
  "viseme_RR",
  "viseme_aa",
  "viseme_E",
  "viseme_I",
  "viseme_O",
  "viseme_U",
];

// Weighted mouth openness for secondary jaw/mouthOpen blendshapes
const VISEME_OPENNESS = {
  viseme_sil: 0.0,
  viseme_PP: 0.04,
  viseme_FF: 0.16,
  viseme_TH: 0.24,
  viseme_DD: 0.28,
  viseme_kk: 0.34,
  viseme_CH: 0.32,
  viseme_SS: 0.2,
  viseme_nn: 0.22,
  viseme_RR: 0.28,
  viseme_aa: 0.72,
  viseme_E: 0.46,
  viseme_I: 0.36,
  viseme_O: 0.62,
  viseme_U: 0.44,
};

const DIGRAPH_MAP = [
  ["th", { viseme: "viseme_TH", weight: 0.78 }],
  ["sh", { viseme: "viseme_CH", weight: 0.8 }],
  ["ch", { viseme: "viseme_CH", weight: 0.82 }],
  ["ph", { viseme: "viseme_FF", weight: 0.85 }],
  ["wh", { viseme: "viseme_U", weight: 0.75 }],
  ["qu", { viseme: "viseme_U", weight: 0.72 }],
  ["ee", { viseme: "viseme_I", weight: 0.85 }],
  ["ea", { viseme: "viseme_I", weight: 0.82 }],
  ["oo", { viseme: "viseme_U", weight: 0.85 }],
  ["ou", { viseme: "viseme_O", weight: 0.82 }],
  ["ow", { viseme: "viseme_O", weight: 0.8 }],
  ["ai", { viseme: "viseme_E", weight: 0.8 }],
  ["ay", { viseme: "viseme_E", weight: 0.8 }],
  ["ng", { viseme: "viseme_nn", weight: 0.68 }],
];

const CHAR_MAP = {
  a: { viseme: "viseme_aa", weight: 0.88 },
  e: { viseme: "viseme_E", weight: 0.82 },
  i: { viseme: "viseme_I", weight: 0.78 },
  o: { viseme: "viseme_O", weight: 0.86 },
  u: { viseme: "viseme_U", weight: 0.8 },
  y: { viseme: "viseme_I", weight: 0.7 },
  p: { viseme: "viseme_PP", weight: 0.92 },
  b: { viseme: "viseme_PP", weight: 0.9 },
  m: { viseme: "viseme_PP", weight: 0.88 },
  f: { viseme: "viseme_FF", weight: 0.88 },
  v: { viseme: "viseme_FF", weight: 0.85 },
  t: { viseme: "viseme_DD", weight: 0.74 },
  d: { viseme: "viseme_DD", weight: 0.74 },
  l: { viseme: "viseme_DD", weight: 0.65 },
  k: { viseme: "viseme_kk", weight: 0.75 },
  g: { viseme: "viseme_kk", weight: 0.72 },
  c: { viseme: "viseme_kk", weight: 0.72 },
  q: { viseme: "viseme_kk", weight: 0.7 },
  s: { viseme: "viseme_SS", weight: 0.78 },
  z: { viseme: "viseme_SS", weight: 0.76 },
  x: { viseme: "viseme_SS", weight: 0.75 },
  j: { viseme: "viseme_CH", weight: 0.76 },
  n: { viseme: "viseme_nn", weight: 0.72 },
  r: { viseme: "viseme_RR", weight: 0.72 },
  w: { viseme: "viseme_U", weight: 0.78 },
  h: { viseme: "viseme_E", weight: 0.45 },
};

/**
 * Convert an English word into an ordered list of Oculus viseme keyframes.
 */
export function wordToVisemes(rawWord) {
  const clean = String(rawWord || "").toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return [{ viseme: "viseme_sil", weight: 0 }];

  const sequence = [];
  let i = 0;
  while (i < clean.length) {
    let matched = null;
    if (i + 1 < clean.length) {
      const pair = clean.slice(i, i + 2);
      const entry = DIGRAPH_MAP.find(([d]) => d === pair);
      if (entry) {
        matched = entry[1];
        i += 2;
      }
    }
    if (!matched) {
      matched = CHAR_MAP[clean[i]] || { viseme: "viseme_E", weight: 0.45 };
      i += 1;
    }
    const prev = sequence[sequence.length - 1];
    if (!prev || prev.viseme !== matched.viseme) {
      sequence.push(matched);
    }
  }

  return sequence.length ? sequence : [{ viseme: "viseme_sil", weight: 0 }];
}

/**
 * Precompute word spans and their viseme frames once per spoken utterance.
 */
export function buildSpeechTimeline(text, rate = 1) {
  const raw = String(text || "");
  const words = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    words.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
      visemes: wordToVisemes(match[0]),
    });
  }

  return {
    active: Boolean(raw.trim()),
    text: raw,
    rate: Math.max(0.6, Math.min(1.6, Number(rate) || 1)),
    startMs: performance.now(),
    lastBoundaryIndex: -1,
    lastBoundaryMs: 0,
    words,
  };
}

/**
 * Sample the current viseme and jaw openness at `nowMs` without allocating in hot paths.
 */
export function sampleVisemeAtTime(timeline, nowMs) {
  if (!timeline || !timeline.active || !timeline.words?.length) {
    return { viseme: "viseme_sil", weight: 0, openness: 0 };
  }

  const rate = timeline.rate || 1;
  let activeWord = null;
  let localProgress = 0;

  // Prefer actual SpeechSynthesis.onboundary offsets when recent (< 650ms)
  if (timeline.lastBoundaryMs > 0 && nowMs - timeline.lastBoundaryMs < 650) {
    const idx = timeline.lastBoundaryIndex;
    activeWord =
      timeline.words.find((w) => idx >= w.start && idx <= w.end) ||
      timeline.words.find((w) => w.start >= idx) ||
      timeline.words[timeline.words.length - 1];

    if (activeWord) {
      const estWordMs = Math.max(170, activeWord.word.length * 52) / rate;
      localProgress = Math.min(0.99, Math.max(0, (nowMs - timeline.lastBoundaryMs) / estWordMs));
    }
  } else {
    // Smooth deterministic fallback (~14.5 chars/sec at rate=1.0) when browser omits onboundary
    const elapsedSec = Math.max(0, (nowMs - timeline.startMs) / 1000);
    const estCharPos = elapsedSec * 14.5 * rate;
    activeWord =
      timeline.words.find((w) => estCharPos >= w.start && estCharPos <= w.end + 1.5) ||
      timeline.words.find((w) => w.start >= estCharPos);

    if (!activeWord) {
      // Gently pulse neutral syllabic motion while utterance audio is still playing
      const cycle = Math.abs(Math.sin(elapsedSec * 9.5 * rate));
      return {
        viseme: cycle > 0.5 ? "viseme_aa" : "viseme_E",
        weight: 0.35 + cycle * 0.35,
        openness: 0.25 + cycle * 0.3,
      };
    }

    const span = Math.max(1, activeWord.end - activeWord.start + 1);
    localProgress = Math.min(0.99, Math.max(0, (estCharPos - activeWord.start) / span));
  }

  const frames = activeWord.visemes;
  const frameIdx = Math.min(frames.length - 1, Math.floor(localProgress * frames.length));
  const frame = frames[frameIdx] || { viseme: "viseme_sil", weight: 0 };

  return {
    viseme: frame.viseme,
    weight: frame.weight,
    openness: (VISEME_OPENNESS[frame.viseme] ?? 0.25) * frame.weight,
  };
}
