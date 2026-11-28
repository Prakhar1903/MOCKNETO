import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { useMicMonitor } from "../hooks/useMicMonitor";
import { useSavedResume } from "../hooks/useSavedResume";
import { StructuredFeedback } from "../components/StructuredFeedback";
import {
  appendUniqueTranscript,
  buildAnswerStructure,
  buildAssistantHelp,
  countFillerWords,
  normalizeText,
  VOICE_PERSONAS,
} from "../utils/voiceCoaching";

const ResponseGauge = ({ score, isAwaiting }) => {
  const pct =
    !isAwaiting && typeof score === "number"
      ? Math.max(0, Math.min(10, score)) / 10
      : 0.5;
  const color = isAwaiting
    ? "#ffffff20"
    : pct >= 0.7
      ? "#10b981"
      : pct >= 0.4
        ? "#f59e0b"
        : "#ef4444";
  const label = isAwaiting
    ? "Awaiting Answer"
    : pct >= 0.7
      ? "Strong"
      : pct >= 0.4
        ? "Solid"
        : "Needs Work";

  const cx = 80;
  const cy = 80;
  const r = 58;
  const toXY = (deg) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const start = toXY(180);
  const end = toXY(0);
  const needle = toXY(180 + pct * 180);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 160 100" className="w-full max-w-[160px]" role="img" aria-label={`Response score: ${isAwaiting ? "awaiting answer" : `${score} out of 10 (${label})`}`}>
        <path
          d={`M ${start.x} ${start.y} A ${r} ${r} 0 0 1 ${end.x} ${end.y}`}
          fill="none"
          stroke="#ffffff08"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <motion.path
          d={`M ${start.x} ${start.y} A ${r} ${r} 0 0 1 ${needle.x} ${needle.y}`}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          animate={{ stroke: color }}
          transition={{ duration: 0.6 }}
        />
        <text
          x={cx}
          y={cy - 8}
          textAnchor="middle"
          fill={isAwaiting ? "rgba(255,255,255,0.2)" : "white"}
          fontSize="24"
          fontWeight="900"
          className="font-sans"
        >
          {isAwaiting ? "—" : typeof score === "number" ? score : "—"}
        </text>
        <text
          x={cx}
          y={cy + 10}
          textAnchor="middle"
          fill={color}
          fontSize="9"
          fontWeight="bold"
          className="font-sans tracking-wide uppercase"
        >
          {label}
        </text>
      </svg>
      <p className="text-[10px] text-white/45 uppercase tracking-widest font-black mt-1 flex items-center gap-1.5">
        <span aria-hidden="true" className="material-symbols-outlined text-xs text-violet-400">
          monitoring
        </span>
        Response Score
      </p>
    </div>
  );
};

const getQuestionText = (item) => {
  if (!item) return "";
  if (typeof item === "string") return item;
  if (typeof item === "object") return String(item.question || item.q || "");
  return "";
};

const getIdealAnswer = (item) => {
  if (!item || typeof item !== "object") return "";
  return String(item.answer || item.a || "").trim();
};

const isBuiltInCompany = (company) => {
  const c = normalizeText(company).toLowerCase();
  return c.includes("google") || c.includes("amazon") || c.includes("microsoft") || c === "ms";
};

const verdictStyles = (verdict) => {
  const v = String(verdict || "").toLowerCase();
  if (v === "strong") return "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35";
  if (v === "okay" || v === "solid") return "bg-amber-500/15 text-amber-300 border border-amber-500/35";
  if (v === "weak") return "bg-red-500/15 text-red-300 border border-red-500/35";
  return "bg-white/10 text-white/75 border border-white/15";
};

const SPECTRUM_BARS = 20;

const VoiceInterview = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const routeConfig = location.state?.config || {};

  const [personaIdx, setPersonaIdx] = useState(
    Math.min(VOICE_PERSONAS.length - 1, Math.max(0, routeConfig.personaIdx ?? 0))
  );
  const persona = VOICE_PERSONAS[personaIdx] || VOICE_PERSONAS[0];

  const [interviewDetails] = useState({
    company: routeConfig.company || "",
    jobRole: routeConfig.jobRole || "Software Engineer",
    level: routeConfig.level || "mid",
    focusArea: routeConfig.focusArea || "behavioral",
    track: routeConfig.track || "tech",
    mbaSpecialization: routeConfig.mbaSpecialization || "marketing",
  });
  const { hasResume, useResumeQuestions, setUseResumeQuestions } = useSavedResume(
    routeConfig.useResumeQuestions
  );

  // Stages: soundcheck -> interview -> feedback (plus permissionError screen)
  const [interviewStage, setInterviewStage] = useState("soundcheck");
  const [permissionError, setPermissionError] = useState("");
  const [isMicOn, setIsMicOn] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const { isMicActive } = useMicMonitor(localStream);

  // Audio Visualizer & Recorder refs
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const animFrameRef = useRef(null);
  const barElsRef = useRef([]);
  const orbRingRef = useRef(null);
  const [micCheckLevel, setMicCheckLevel] = useState(0);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [isVisualizerPaused, setIsVisualizerPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false
      : false
  );

  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordedUrlsRef = useRef([]);
  const [questionRecordings, setQuestionRecordings] = useState({});

  // Interview Session State
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [answerChecks, setAnswerChecks] = useState([]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [answerCheck, setAnswerCheck] = useState(null);
  const [assistantHelp, setAssistantHelp] = useState(null);
  const [answerStructure, setAnswerStructure] = useState(null);
  const [showFramework, setShowFramework] = useState(false);
  const [showIdealAnswer, setShowIdealAnswer] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [savedSessionId, setSavedSessionId] = useState(null);
  const [startedAt] = useState(() => new Date());
  const [hintCredits, setHintCredits] = useState(3);
  const [submitWarning, setSubmitWarning] = useState(null); // null | 'empty' | 'short' | 'short-confirmed'
  const [showExitModal, setShowExitModal] = useState(false);
  const [rightTab, setRightTab] = useState("transcript"); // 'transcript' | 'log'

  // Speech Recognition & Speech Synthesis State
  const recognitionRef = useRef(null);
  const sttSessionRef = useRef({ final: "", interim: "" });
  const shouldListenRef = useRef(false);
  const lastHelpQuestionIndexRef = useRef(-1);
  const lastCheckedAnswerRef = useRef("");
  const wordTimestampsRef = useRef([]);
  const currentQIdxRef = useRef(0);
  const isListeningRef = useRef(false);
  const isSpeakingRef = useRef(false);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isVoiceMuted, setIsVoiceMuted] = useState(() => {
    try {
      const raw = localStorage.getItem("appSettings");
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed.autoPlayVoice === "boolean" ? !parsed.autoPlayVoice : false;
    } catch {
      return false;
    }
  });
  const isVoiceMutedRef = useRef(isVoiceMuted);

  // Delivery Analytics
  const [wpm, setWpm] = useState(0);
  const [fillerCount, setFillerCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(300);
  const timerRef = useRef(null);

  useEffect(() => {
    currentQIdxRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    isVoiceMutedRef.current = isVoiceMuted;
  }, [isVoiceMuted]);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const formatTime = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  // Timer per question (pauses if mic disconnects)
  useEffect(() => {
    if (interviewStage === "interview" && isMicActive) {
      setTimeLeft(300);
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 0) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [interviewStage, currentQuestionIndex, isMicActive]);

  // Real-time Web Audio Analyser Loop (drives both Soundcheck Meter and Call Orb)
  useEffect(() => {
    if (!localStream || !isMicOn) return undefined;

    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioContextCtor();
      }
      if (!analyserRef.current) {
        analyserRef.current = audioCtxRef.current.createAnalyser();
        analyserRef.current.fftSize = 64;
        analyserRef.current.smoothingTimeConstant = 0.78;
        const source = audioCtxRef.current.createMediaStreamSource(localStream);
        source.connect(analyserRef.current);
      }

      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      let tick = 0;

      const updateAudioVisuals = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          sum += dataArray[i];
        }
        const avgLevel = Math.min(1, sum / (dataArray.length * 140));

        tick += 1;
        if (tick % 4 === 0) {
          setMicCheckLevel(Math.round(avgLevel * 100));
        }

        const allowMotion = !reducedMotion && !isVisualizerPaused;

        // Drive 20-bar frequency spectrum directly via DOM refs for 60fps zero re-renders
        for (let i = 0; i < SPECTRUM_BARS; i += 1) {
          const el = barElsRef.current[i];
          if (!el) continue;
          let norm = 0.12;
          if (allowMotion) {
            if (isSpeakingRef.current) {
              const t = performance.now() * 0.006;
              norm = 0.25 + 0.65 * Math.abs(Math.sin(t + i * 0.45) * Math.cos(t * 0.6 - i * 0.2));
            } else if (isListeningRef.current) {
              const bin = dataArray[i % dataArray.length] || 0;
              norm = Math.max(0.14, Math.min(1, (bin / 190) + avgLevel * 0.35));
            }
          }
          el.style.transform = `scaleY(${norm.toFixed(3)})`;
        }

        if (orbRingRef.current) {
          const scale = allowMotion
            ? isListeningRef.current
              ? 1 + avgLevel * 0.24
              : isSpeakingRef.current
                ? 1.06 + Math.sin(performance.now() * 0.008) * 0.06
                : 1
            : 1;
          orbRingRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        }

        animFrameRef.current = requestAnimationFrame(updateAudioVisuals);
      };

      animFrameRef.current = requestAnimationFrame(updateAudioVisuals);
    } catch {
      // AudioContext unavailable
    }

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [localStream, isMicOn, reducedMotion, isVisualizerPaused]);

  const stopRecording = useCallback(() => {
    try {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
    } catch {}
  }, []);

  const startRecordingForQuestion = useCallback(
    (qIndex) => {
      try {
        const stream = streamRef.current;
        if (!stream || typeof MediaRecorder === "undefined") return;
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
        recordedChunksRef.current = [];
        const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
        const mimeType = preferred.find((t) => MediaRecorder.isTypeSupported(t));
        const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          if (!recordedChunksRef.current.length) return;
          const blob = new Blob(recordedChunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          });
          const url = URL.createObjectURL(blob);
          recordedUrlsRef.current.push(url);
          recordedChunksRef.current = [];
          setQuestionRecordings((prev) => ({ ...prev, [qIndex]: url }));
        };
        recorder.start();
      } catch {}
    },
    []
  );

  const stopMic = useCallback(() => {
    stopRecording();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLocalStream(null);
    setIsMicOn(false);
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
      analyserRef.current = null;
    }
  }, [stopRecording]);

  const startMic = useCallback(async () => {
    setPermissionError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      streamRef.current = stream;
      setLocalStream(stream);
      setIsMicOn(true);
      return stream;
    } catch (err) {
      setPermissionError(err?.message || "Microphone access denied or disconnected.");
      stopMic();
      return null;
    }
  }, [stopMic]);

  // Initialize mic cleanly in pre-call soundcheck lobby
  useEffect(() => {
    const urlsToRevoke = recordedUrlsRef.current;
    void startMic();
    return () => {
      shouldListenRef.current = false;
      stopMic();
      try {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      } catch {}
      try {
        recognitionRef.current?.stop();
      } catch {}
      urlsToRevoke.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSpeechRecognition = useCallback(() => {
    shouldListenRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {}
    stopRecording();
    setIsListening(false);
    const finalText = normalizeText(sttSessionRef.current.final);
    if (finalText) setCurrentAnswer(finalText);
    sttSessionRef.current.interim = "";
  }, [stopRecording]);

  const pickPersonaVoice = useCallback((p) => {
    try {
      if (!("speechSynthesis" in window)) return null;
      const voices = window.speechSynthesis.getVoices() || [];
      const english = voices.filter((v) => /^en/i.test(v.lang));
      if (!english.length) return null;
      return english.find((v) => p.voiceHint.test(v.name)) || english[0];
    } catch {
      return null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch {}
    setIsSpeaking(false);
  }, []);

  const speakUtterance = useCallback(
    (text, { targetPersona = persona, force = false, onEnd } = {}) => {
      const clean = normalizeText(text);
      if (!clean) {
        onEnd?.();
        return;
      }
      if (!force && isVoiceMutedRef.current) {
        onEnd?.();
        return;
      }
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onEnd?.();
        return;
      }

      try {
        if (isListeningRef.current) stopSpeechRecognition();
        window.speechSynthesis.cancel();

        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = targetPersona.lang || "en-US";
        utter.rate = targetPersona.rate || 1;
        utter.pitch = targetPersona.pitch || 1;
        const chosenVoice = pickPersonaVoice(targetPersona);
        if (chosenVoice) utter.voice = chosenVoice;

        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => {
          setIsSpeaking(false);
          onEnd?.();
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          onEnd?.();
        };
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
        onEnd?.();
      }
    },
    [persona, pickPersonaVoice, stopSpeechRecognition]
  );

  const testSpeakerVoice = () => {
    setIsTestingVoice(true);
    speakUtterance(`Hi, I'm ${persona.name}. Ready when you are.`, {
      targetPersona: persona,
      force: true,
      onEnd: () => setIsTestingVoice(false),
    });
  };

  const provideInstantHelp = useCallback(
    (reason) => {
      const q = getQuestionText(questions[currentQIdxRef.current]);
      if (!q) return;
      if (lastHelpQuestionIndexRef.current === currentQIdxRef.current) return;
      lastHelpQuestionIndexRef.current = currentQIdxRef.current;

      const help = buildAssistantHelp(q, interviewDetails.company);
      setAssistantHelp(help);
      setAnswerStructure(buildAnswerStructure(q));
      setShowFramework(true);

      const cur = normalizeText(currentAnswer);
      const looksLikeIDK =
        /\b(idk|i\s*(do\s*not|don't)\s*know|i\s*dont\s*know|dont\s*know|no\s*idea|not\s*sure|can't\s*answer|cannot\s*answer)\b/i.test(
          cur
        );
      if (!cur || looksLikeIDK || reason === "empty") {
        setCurrentAnswer(help.sampleAnswer);
        sttSessionRef.current.final = help.sampleAnswer;
        sttSessionRef.current.interim = "";
      }

      speakUtterance(help.spokenText);
    },
    [questions, interviewDetails.company, currentAnswer, speakUtterance]
  );

  // Setup continuous SpeechRecognition + delivery WPM / filler metrics
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return undefined;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onresult = (event) => {
      let interim = "";
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i]?.[0]?.transcript || "";
        if (event.results[i].isFinal) finalChunk += `${piece} `;
        else interim += `${piece} `;
      }

      if (finalChunk.trim()) {
        sttSessionRef.current.final = appendUniqueTranscript(
          sttSessionRef.current.final,
          finalChunk
        );

        const now = Date.now();
        const words = finalChunk.trim().split(/\s+/).filter(Boolean);
        wordTimestampsRef.current.push({ timestamp: now, count: words.length });
        const cutoff = now - 20000;
        wordTimestampsRef.current = wordTimestampsRef.current.filter((w) => w.timestamp > cutoff);
        const recentWords = wordTimestampsRef.current.reduce((s, e) => s + e.count, 0);
        const oldest = wordTimestampsRef.current[0];
        if (oldest && now - oldest.timestamp > 2500) {
          setWpm(Math.round((recentWords / (now - oldest.timestamp)) * 60000));
        }
      }

      sttSessionRef.current.interim = normalizeText(interim);
      const combined = sttSessionRef.current.interim
        ? `${sttSessionRef.current.final} ${sttSessionRef.current.interim}`.trim()
        : normalizeText(sttSessionRef.current.final);

      setCurrentAnswer(combined);
      setFillerCount(countFillerWords(combined));

      if (
        /\b(idk|i\s*(do\s*not|don't)\s*know|i\s*dont\s*know|dont\s*know|no\s*idea|not\s*sure|can't\s*answer|cannot\s*answer)\b/i.test(
          combined
        )
      ) {
        stopSpeechRecognition();
        provideInstantHelp("idk");
      }
    };

    rec.onerror = () => {
      shouldListenRef.current = false;
      setIsListening(false);
    };

    rec.onend = () => {
      const finalText = normalizeText(sttSessionRef.current.final);
      if (finalText) setCurrentAnswer(finalText);
      sttSessionRef.current.interim = "";

      if (shouldListenRef.current) {
        setTimeout(() => {
          try {
            rec.start();
            setIsListening(true);
          } catch {
            setIsListening(false);
          }
        }, 180);
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {}
    };
  }, [provideInstantHelp, stopSpeechRecognition]);

  const toggleListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) {
      alert("Speech recognition is not supported in this browser. You can type in the Live Transcript panel.");
      return;
    }
    if (isListeningRef.current) {
      stopSpeechRecognition();
    } else {
      if (isSpeakingRef.current) stopSpeaking();
      try {
        const base = normalizeText(currentAnswer);
        sttSessionRef.current.final = base;
        sttSessionRef.current.interim = "";
        shouldListenRef.current = true;
        rec.start();
        setIsListening(true);
        startRecordingForQuestion(currentQIdxRef.current);
      } catch {
        setIsListening(true);
      }
    }
  }, [currentAnswer, startRecordingForQuestion, stopSpeaking, stopSpeechRecognition]);

  // Keyboard shortcuts: Space (toggles mic outside text inputs/buttons), Escape (closes Exit modal)
  useEffect(() => {
    if (interviewStage !== "interview") return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && showExitModal) {
        setShowExitModal(false);
        return;
      }
      if (e.code !== "Space") return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "textarea" || tag === "input" || tag === "select" || tag === "button") return;
      if (showExitModal || !isMicOn || isChecking) return;
      e.preventDefault();
      toggleListening();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [interviewStage, showExitModal, isMicOn, isChecking, toggleListening]);

  // Single clean trigger to update coaching framework & speak question when question changes
  useEffect(() => {
    if (interviewStage !== "interview") return;
    const qText = getQuestionText(questions[currentQuestionIndex]);
    if (!qText) return;
    setAnswerStructure(buildAnswerStructure(qText));
    setShowIdealAnswer(false);
    speakUtterance(qText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interviewStage, questions, currentQuestionIndex]);

  const resetQuestionTurnState = () => {
    if (isListeningRef.current) stopSpeechRecognition();
    sttSessionRef.current = { final: "", interim: "" };
    wordTimestampsRef.current = [];
    setCurrentAnswer("");
    setAssistantHelp(null);
    setAnswerCheck(null);
    setSubmitWarning(null);
    setShowIdealAnswer(false);
    setWpm(0);
    setFillerCount(0);
    lastCheckedAnswerRef.current = "";
  };

  const generateQuestions = async () => {
    stopSpeaking();
    setIsLoading(true);
    try {
      const useBank = isBuiltInCompany(interviewDetails.company);
      const token = localStorage.getItem("token");
      const response = await fetch("/api/interview/questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          company: interviewDetails.company,
          jobRole: interviewDetails.jobRole,
          level: interviewDetails.level,
          focusArea: interviewDetails.focusArea,
          track: interviewDetails.track,
          mbaSpecialization: interviewDetails.mbaSpecialization,
          useResumeQuestions: Boolean(useResumeQuestions),
          ...(useBank ? {} : { count: 5 }),
        }),
        credentials: "include",
      });

      if (response.status === 401) {
        localStorage.removeItem("user");
        localStorage.removeItem("token");
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(errText || `Failed to fetch questions (${response.status})`);
      }

      const data = await response.json();
      const qs = Array.isArray(data?.questions) ? data.questions.slice(0, 8) : [];
      if (!qs.length) throw new Error("No questions received");

      if (!isMicOn) await startMic();

      resetQuestionTurnState();
      setQuestions(qs);
      setAnswers([]);
      setAnswerChecks([]);
      setCurrentQuestionIndex(0);
      lastHelpQuestionIndexRef.current = -1;
      setInterviewStage("interview");
    } catch (error) {
      console.error("Error generating questions:", error);
      alert("Failed to start voice interview. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const checkCurrentAnswer = async () => {
    const q = getQuestionText(questions[currentQuestionIndex]);
    const a = normalizeText(currentAnswer);
    if (!q || !a) return null;

    if (isListeningRef.current) stopSpeechRecognition();
    setIsChecking(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("/api/interview/check-answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          company: interviewDetails.company,
          jobRole: interviewDetails.jobRole,
          level: interviewDetails.level,
          focusArea: interviewDetails.focusArea,
          track: interviewDetails.track,
          mbaSpecialization: interviewDetails.mbaSpecialization,
          question: q,
          answer: a,
        }),
        credentials: "include",
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(errText || `Failed to check answer (${response.status})`);
      }

      const data = await response.json();
      const item = {
        index: currentQuestionIndex,
        answer: a,
        verdict: data?.verdict,
        score: typeof data?.score === "number" ? data.score : undefined,
        encouragement: data?.encouragement,
        good: Array.isArray(data?.good) ? data.good : [],
        improve: Array.isArray(data?.improve) ? data.improve : [],
        resources: Array.isArray(data?.resources) ? data.resources : [],
        feedback: String(data?.feedback || data?.helpful || "").trim(),
        improvedAnswer: String(data?.improvedAnswer || "").trim(),
        source: data?.source || "unknown",
      };
      setAnswerCheck(item);
      lastCheckedAnswerRef.current = a;

      const spokenReaction =
        item.feedback.split(/(?<=[.!?])\s+/)[0]?.slice(0, 160) ||
        item.encouragement ||
        "Answer evaluated. Review your score or click next when ready.";
      speakUtterance(spokenReaction);

      return item;
    } catch (e) {
      const errItem = {
        index: currentQuestionIndex,
        answer: a,
        verdict: "Okay",
        feedback: e?.message || "Unable to check answer right now.",
        source: "error",
      };
      setAnswerCheck(errItem);
      lastCheckedAnswerRef.current = a;
      return errItem;
    } finally {
      setIsChecking(false);
    }
  };

  const advanceToNext = () => {
    setAnswerChecks((prev) => {
      const updated = [...prev];
      updated[currentQuestionIndex] = answerCheck;
      return updated;
    });
    setAnswers((prev) => {
      const updated = [...prev];
      updated[currentQuestionIndex] = normalizeText(currentAnswer);
      return updated;
    });

    resetQuestionTurnState();
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const skipQuestion = () => {
    if (hintCredits <= 0) return;
    stopSpeaking();
    setHintCredits((c) => c - 1);
    setAnswerChecks((prev) => {
      const updated = [...prev];
      updated[currentQuestionIndex] = { skipped: true, index: currentQuestionIndex };
      return updated;
    });
    setAnswers((prev) => {
      const updated = [...prev];
      updated[currentQuestionIndex] = "";
      return updated;
    });
    resetQuestionTurnState();
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const saveCompletedSession = async (finalAnswers, finalAnswerChecks, overallFeedbackText) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const answeredChecks = finalAnswerChecks.filter((c) => c && typeof c.score === "number");
      const avgScore = answeredChecks.length
        ? Math.round(
            answeredChecks.reduce((sum, c) => sum + (c.score || 0), 0) / answeredChecks.length
          ) * 10
        : 0;

      const endedAtVal = new Date();
      const durationMins = Math.max(1, Math.round((endedAtVal - startedAt) / 60000));

      const sessionPayload = {
        date: new Date().toISOString(),
        mode: "voice",
        company: interviewDetails.company || "Mock",
        jobRole: interviewDetails.jobRole || "Interview",
        level: interviewDetails.level || "mid",
        focusArea: interviewDetails.focusArea || "general",
        track: interviewDetails.track || "general",
        mbaSpecialization: interviewDetails.mbaSpecialization || "",
        interviewer: `${persona.name} (${persona.title})`,
        score: avgScore,
        overallFeedback: overallFeedbackText,
        questions: questions.map((q, i) => ({
          questionText: getQuestionText(q),
          answerText: finalAnswers[i] || "",
          verdict: finalAnswerChecks[i]?.verdict || "",
          aiFeedback: finalAnswerChecks[i]?.feedback || "",
          score: finalAnswerChecks[i]?.score,
          improvedAnswer: finalAnswerChecks[i]?.improvedAnswer || "",
        })),
        startedAt,
        endedAt: endedAtVal,
        duration: durationMins,
      };

      const res = await fetch("/api/interview/history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sessionPayload),
        credentials: "include",
      });
      const saved = await res.json().catch(() => null);
      if (saved?.id) setSavedSessionId(saved.id);
    } catch {
      // ignore history save error
    }
  };

  const generateFeedback = async (finalAnswers = answers, finalAnswerChecks = answerChecks) => {
    stopSpeaking();
    setIsLoading(true);
    let generatedFeedback = "";
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("/api/interview/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          company: interviewDetails.company,
          jobRole: interviewDetails.jobRole,
          level: interviewDetails.level,
          focusArea: interviewDetails.focusArea,
          track: interviewDetails.track,
          mbaSpecialization: interviewDetails.mbaSpecialization,
          persona: persona.name,
          questions: questions.map(getQuestionText),
          answers: finalAnswers,
        }),
        credentials: "include",
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(errText || `Failed to fetch feedback (${response.status})`);
      }

      const data = await response.json();
      generatedFeedback = data?.feedback || "No feedback generated.";
    } catch {
      generatedFeedback =
        "Session Overview:\n\n" +
        questions
          .map((q, i) => `Q${i + 1}: ${getQuestionText(q)}\nA: ${finalAnswers[i] || "No answer"}\n`)
          .join("\n");
    } finally {
      setFeedback(generatedFeedback);
      setInterviewStage("feedback");
      setIsLoading(false);
      stopSpeechRecognition();
      stopMic();
      void saveCompletedSession(finalAnswers, finalAnswerChecks, generatedFeedback);
    }
  };

  const submitFinalAnswer = async (evaluatedOverride = null) => {
    stopSpeaking();
    const answer = normalizeText(currentAnswer);
    const updated = [...answers];
    const updatedChecks = [...answerChecks];

    if (answer) {
      const normalized = answer;
      const alreadyChecked =
        evaluatedOverride ||
        (answerCheck &&
          answerCheck.index === currentQuestionIndex &&
          normalizeText(answerCheck.answer) === normalized &&
          lastCheckedAnswerRef.current === normalized);

      if (!alreadyChecked) {
        const result = await checkCurrentAnswer();
        if (result) {
          updated[currentQuestionIndex] = normalized;
          updatedChecks[currentQuestionIndex] = result;
        }
        return;
      }

      updated[currentQuestionIndex] = normalized;
      updatedChecks[currentQuestionIndex] = evaluatedOverride || answerCheck;
    }

    setAnswers(updated);
    setAnswerChecks(updatedChecks);
    await generateFeedback(updated, updatedChecks);
  };

  const handlePrimaryAction = async (overrideConfirm = false) => {
    const normalized = normalizeText(currentAnswer);
    const wordCount = normalized ? normalized.split(/\s+/).length : 0;
    const isLast = currentQuestionIndex === questions.length - 1;

    const alreadyChecked =
      answerCheck &&
      answerCheck.index === currentQuestionIndex &&
      normalizeText(answerCheck.answer) === normalized &&
      lastCheckedAnswerRef.current === normalized;

    if (alreadyChecked) {
      if (isLast) {
        await submitFinalAnswer(answerCheck);
      } else {
        advanceToNext();
      }
      return;
    }

    if (wordCount === 0) {
      if (isLast && answers.some((a) => normalizeText(a).length > 0)) {
        await submitFinalAnswer();
        return;
      }
      setSubmitWarning("empty");
      return;
    }

    if (wordCount < 10 && !overrideConfirm && submitWarning !== "short-confirmed") {
      setSubmitWarning("short");
      return;
    }

    setSubmitWarning(null);
    await checkCurrentAnswer();
  };

  const currentVibeScore = useMemo(() => {
    if (answerCheck && typeof answerCheck.score === "number") return answerCheck.score;
    const scores = answerChecks
      .filter((c) => c && typeof c.score === "number")
      .map((c) => c.score);
    return scores.length
      ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
      : null;
  }, [answerCheck, answerChecks]);

  const isAwaitingVibe = currentVibeScore === null;

  const isCurrentEvaluated =
    Boolean(answerCheck) &&
    answerCheck.index === currentQuestionIndex &&
    normalizeText(answerCheck.answer) === normalizeText(currentAnswer) &&
    lastCheckedAnswerRef.current === normalizeText(currentAnswer);

  const callStatus = isChecking
    ? { label: "Evaluating", dot: "bg-amber-400", tone: "text-amber-300" }
    : isSpeaking
      ? { label: "AI Speaking", dot: "bg-violet-400", tone: "text-violet-300" }
      : isListening
        ? { label: "Listening", dot: "bg-emerald-400", tone: "text-emerald-300" }
        : { label: "Ready", dot: "bg-white/40", tone: "text-white/70" };

  const currentIdealSample =
    getIdealAnswer(questions[currentQuestionIndex]) ||
    buildAssistantHelp(getQuestionText(questions[currentQuestionIndex]), interviewDetails.company)
      .sampleAnswer;

  const toggleVoiceMute = () => {
    setIsVoiceMuted((prev) => {
      const next = !prev;
      if (next) stopSpeaking();
      return next;
    });
  };

  return (
    <div className="h-full w-full flex flex-col bg-background text-foreground transition-colors duration-300 overflow-hidden relative">
      {/* Ambient Backdrop */}
      <div className="fixed inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute top-0 left-1/4 w-[600px] h-[400px] bg-violet-600/8 blur-[120px] rounded-full" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[300px] bg-indigo-600/8 blur-[100px] rounded-full" />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {/* ── ERROR SCREEN ── */}
        {permissionError && interviewStage !== "interview" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 flex items-center justify-center z-50 p-6"
          >
            <div className="glass rounded-[2.5rem] p-10 max-w-lg w-full text-center shadow-premium bg-background/90 backdrop-blur-xl border border-white/10">
              <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center">
                <span aria-hidden="true" className="material-symbols-outlined text-3xl text-red-400">
                  mic_off
                </span>
              </div>
              <h1 className="text-2xl font-bold mb-2 text-red-400">Microphone Required</h1>
              <p className="text-foreground/70 mb-8 text-sm leading-relaxed">{permissionError}</p>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => void startMic()}
                  className="px-6 py-3 rounded-2xl bg-secondary hover:bg-secondary/80 font-bold transition-all text-sm text-foreground"
                >
                  Retry Microphone
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/chat-interview", { state: location.state })}
                  className="px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] transition-all text-sm"
                >
                  Switch to Chat Mode
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="px-6 py-3 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 font-bold transition-all text-sm text-foreground"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── PRE-CALL SOUND CHECK LOBBY ── */}
        {interviewStage === "soundcheck" && !permissionError && (
          <motion.div
            key="soundcheck"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 overflow-y-auto p-4 md:p-8 flex items-center justify-center z-20"
          >
            <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Audio Check & Voice Calibration */}
              <div className="lg:col-span-7 glass rounded-[2rem] p-6 md:p-8 border border-white/8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/60 mb-3">
                        <span
                          className={`w-2 h-2 rounded-full ${isMicOn ? "bg-emerald-400" : "bg-amber-400"}`}
                        />
                        {isMicOn ? "Audio Studio Ready" : "Checking Microphone"}
                      </span>
                      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                        Executive Voice Screening
                      </h1>
                    </div>
                  </div>

                  {/* Real-time Mic Level & Test Visualizer */}
                  <div className="rounded-2xl bg-black/35 border border-white/8 p-6 mb-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-white/60 flex items-center gap-2">
                        <span aria-hidden="true" className="material-symbols-outlined text-base text-emerald-400">
                          graphic_eq
                        </span>
                        Microphone Input Check
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-400">
                        {isMicOn ? `${micCheckLevel}% input` : "Connecting..."}
                      </span>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 h-16 px-4 rounded-xl bg-black/40 border border-white/5">
                      {Array.from({ length: SPECTRUM_BARS }).map((_, idx) => {
                        const threshold = ((idx + 1) / SPECTRUM_BARS) * 100;
                        const active = isMicOn && micCheckLevel >= threshold * 0.45;
                        return (
                          <div
                            key={idx}
                            className={`flex-1 rounded-full transition-all duration-100 ${
                              active ? "bg-emerald-400" : "bg-white/10"
                            }`}
                            style={{
                              height: active
                                ? `${Math.min(100, 28 + micCheckLevel * 0.65)}%`
                                : "18%",
                            }}
                          />
                        );
                      })}
                    </div>
                    <p className="text-xs text-white/45 mt-3">
                      Speak a quick sentence to verify your microphone picks up cleanly before starting.
                    </p>
                  </div>

                  {/* Speaker / Voice Check */}
                  <div className="rounded-2xl bg-white/3 border border-white/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-black text-white shrink-0"
                        style={{
                          backgroundColor: `${persona.color}25`,
                          border: `1px solid ${persona.color}60`,
                        }}
                      >
                        {persona.avatar}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{persona.name}</p>
                        <p className="text-xs text-white/50">{persona.title}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={testSpeakerVoice}
                      className="px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 shrink-0 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-base">
                        {isTestingVoice ? "volume_up" : "play_circle"}
                      </span>
                      {isTestingVoice ? "Playing Sample..." : "Test Interviewer Voice"}
                    </button>
                  </div>
                </div>

                {/* Audio Tips */}
                <div className="mt-6 pt-5 border-t border-white/5 flex flex-wrap gap-4 text-xs text-white/45">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="material-symbols-outlined text-sm text-primary">
                      keyboard
                    </span>
                    Press Space anytime to toggle mic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="material-symbols-outlined text-sm text-emerald-400">
                      auto_awesome
                    </span>
                    Includes answer pacing, filler check & playback
                  </span>
                </div>
              </div>

              {/* Right 5 cols: Persona & Session Setup */}
              <div className="lg:col-span-5 glass rounded-[2rem] p-6 md:p-8 border border-white/8 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] uppercase font-black tracking-widest text-white/35 mb-3">
                    Select Interviewer
                  </p>
                  <div className="space-y-2.5 mb-6">
                    {VOICE_PERSONAS.map((p, idx) => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => setPersonaIdx(idx)}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all focus-visible:outline-2 focus-visible:outline-primary ${
                          personaIdx === idx
                            ? "bg-primary/12 border-primary shadow-sm shadow-primary/15"
                            : "bg-white/3 border-white/8 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-black text-white shrink-0"
                            style={{
                              backgroundColor: `${p.color}25`,
                              border: `1px solid ${p.color}55`,
                            }}
                          >
                            {p.avatar}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{p.name}</p>
                            <p className="text-[11px] text-white/45 truncate">{p.title}</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 text-white/60 ml-2 shrink-0">
                          {p.style}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="rounded-2xl bg-white/3 border border-white/8 p-4 space-y-2 mb-6">
                    <p className="text-[9px] uppercase font-black tracking-widest text-white/35 mb-1">
                      Session Summary
                    </p>
                    {[
                      { label: "Role", value: interviewDetails.jobRole },
                      { label: "Level", value: interviewDetails.level },
                      { label: "Company", value: interviewDetails.company || "General Practice" },
                      { label: "Focus", value: interviewDetails.focusArea },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex justify-between items-center text-xs">
                        <span className="text-white/40 font-medium">{label}</span>
                        <span className="text-white/85 font-bold capitalize truncate max-w-[165px]">
                          {value}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center text-xs pt-0.5">
                      <span className="text-white/40 font-medium">Resume Mode</span>
                      {hasResume ? (
                        <button
                          type="button"
                          onClick={() => setUseResumeQuestions((prev) => !prev)}
                          aria-pressed={useResumeQuestions}
                          className={`px-2.5 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-wider transition-colors ${
                            useResumeQuestions
                              ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                              : "bg-white/5 border-white/15 text-white/60 hover:text-white"
                          }`}
                        >
                          {useResumeQuestions ? "CV Linked · On" : "Standard"}
                        </button>
                      ) : (
                        <span className="text-white/85 font-bold">Standard</span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={generateQuestions}
                    disabled={isLoading || !isMicOn}
                    className="shine-hover w-full py-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white font-extrabold text-base shadow-xl shadow-purple-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                  >
                    {isLoading ? "Preparing Questions..." : "Start Voice Interview →"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      stopMic();
                      navigate("/dashboard");
                    }}
                    className="w-full mt-3 py-2 text-xs font-bold uppercase tracking-wider text-white/40 hover:text-white/75 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-sm">
                      arrow_back
                    </span>
                    Return to Dashboard
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── INTERVIEW STAGE ── */}
        {interviewStage === "interview" && questions.length > 0 && (
          <motion.div
            key="interview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col"
          >
            {/* Mid-Session Drop Banner */}
            {!isMicActive && (
              <div
                role="alert"
                className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-amber-500/15 border border-amber-500/30 px-5 py-2.5 rounded-2xl shadow-xl backdrop-blur-xl flex items-center gap-4"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-amber-400">
                  warning
                </span>
                <span className="text-amber-300 font-bold text-xs sm:text-sm">
                  Microphone disconnected — Timer paused
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigate("/chat-interview", { state: location.state })}
                    className="px-3 py-1.5 bg-amber-500/20 text-amber-200 rounded-lg text-xs font-bold hover:bg-amber-500/30 transition-colors"
                  >
                    Switch to Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => void submitFinalAnswer()}
                    className="px-3 py-1.5 bg-red-500/20 text-red-200 rounded-lg text-xs font-bold hover:bg-red-500/30 transition-colors"
                  >
                    End Session
                  </button>
                </div>
              </div>
            )}

            {/* TOP BAR */}
            <header className="relative z-20 flex items-center justify-between px-4 md:px-6 py-3 border-b border-white/5 bg-black/45 backdrop-blur-xl flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black text-white shrink-0"
                  style={{
                    backgroundColor: `${persona.color}25`,
                    border: `1px solid ${persona.color}55`,
                  }}
                >
                  {persona.avatar}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{persona.name}</p>
                  <p className="text-[11px] text-white/40 truncate">
                    {persona.title} · {interviewDetails.company || "Mock Screening"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 md:gap-4">
                {/* Live Call Status Pill */}
                <div
                  aria-live="polite"
                  className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10"
                >
                  <span className={`w-2 h-2 rounded-full ${callStatus.dot}`} />
                  <span className={`text-[11px] font-bold ${callStatus.tone}`}>
                    {callStatus.label}
                  </span>
                </div>

                {/* Voice Mute Toggle */}
                <button
                  type="button"
                  onClick={toggleVoiceMute}
                  aria-pressed={isVoiceMuted}
                  aria-label={isVoiceMuted ? "Unmute AI interviewer voice" : "Mute AI interviewer voice"}
                  className={`p-2 rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                    isVoiceMuted
                      ? "bg-red-500/15 border-red-500/35 text-red-300"
                      : "bg-white/5 border-white/10 text-white/75 hover:text-white"
                  }`}
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] block">
                    {isVoiceMuted ? "volume_off" : "volume_up"}
                  </span>
                </button>

                {/* Visualizer Motion Pause Toggle */}
                <button
                  type="button"
                  onClick={() => setIsVisualizerPaused((p) => !p)}
                  aria-label={isVisualizerPaused ? "Resume audio visualizer" : "Pause audio visualizer"}
                  className="hidden md:flex p-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] block">
                    {isVisualizerPaused ? "play_arrow" : "pause"}
                  </span>
                </button>

                <div className="hidden md:flex items-center gap-1 text-[11px] text-white/45 font-bold">
                  <span aria-hidden="true" className="material-symbols-outlined text-sm text-amber-400">
                    lightbulb
                  </span>
                  <span>{hintCredits}</span>
                </div>

                <div
                  className={`font-mono text-base md:text-lg font-black tabular-nums ${
                    timeLeft < 20 ? "text-red-400" : timeLeft < 60 ? "text-amber-400" : "text-white"
                  }`}
                >
                  {formatTime(timeLeft)}
                </div>

                <div className="text-xs text-white/40 font-semibold">
                  Q{currentQuestionIndex + 1}/{questions.length}
                </div>

                <button
                  type="button"
                  onClick={() => setShowExitModal(true)}
                  aria-label="Leave voice interview"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white/60 hover:text-red-400 hover:bg-red-500/10 border border-white/10 transition-all flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    logout
                  </span>
                  <span className="hidden sm:inline">Leave</span>
                </button>
              </div>
            </header>

            {/* 3-COLUMN BODY */}
            <div className="relative z-10 flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden min-h-0">
              {/* LEFT PANEL: Prompt, Framework, Progress, Coaching */}
              <aside className="w-full lg:w-[270px] flex-shrink-0 flex flex-col gap-3.5 p-4 border-b lg:border-b-0 lg:border-r border-white/5 lg:overflow-y-auto custom-scrollbar">
                <div className="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                      Question {currentQuestionIndex + 1}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakUtterance(getQuestionText(questions[currentQuestionIndex]), {
                          force: true,
                        })
                      }
                      aria-label="Repeat question aloud"
                      className="text-white/50 hover:text-white transition-colors"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                        replay
                      </span>
                    </button>
                  </div>
                  <p className="text-sm text-white/85 leading-relaxed">
                    {getQuestionText(questions[currentQuestionIndex])}
                  </p>
                </div>

                {/* Collapsible Answer Structure */}
                {answerStructure && (
                  <div className="rounded-2xl border border-white/8 bg-white/3 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowFramework((s) => !s)}
                      aria-expanded={showFramework}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
                    >
                      <span className="text-[10px] font-black uppercase tracking-widest text-white/60 flex items-center gap-1.5">
                        <span aria-hidden="true" className="material-symbols-outlined text-sm text-violet-400">
                          schema
                        </span>
                        Framework Guide
                      </span>
                      <span aria-hidden="true" className="material-symbols-outlined text-base text-white/40">
                        {showFramework ? "expand_less" : "expand_more"}
                      </span>
                    </button>
                    {showFramework && (
                      <div className="px-4 pb-4 pt-1 border-t border-white/5">
                        <p className="text-xs font-bold text-violet-300 mb-1.5">
                          {answerStructure.title}
                        </p>
                        <pre className="whitespace-pre-wrap font-sans text-[11px] text-white/70 leading-relaxed">
                          {answerStructure.template}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {/* Progress Stepper */}
                <div className="rounded-2xl border border-white/8 bg-white/3 p-4">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/35 mb-3">
                    Progress
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {questions.map((_, i) => {
                      const check = answerChecks[i];
                      const isDone = Boolean(answers[i]);
                      const isCurrent = i === currentQuestionIndex;
                      const v = String(check?.verdict || "").toLowerCase();
                      return (
                        <div
                          key={i}
                          className={`w-7 h-7 rounded-full border text-[10px] font-black flex items-center justify-center transition-all ${
                            isCurrent
                              ? "bg-primary border-primary text-primary-foreground shadow-[0_0_10px_rgba(139,92,246,0.5)]"
                              : isDone && v === "strong"
                                ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                                : isDone && v === "weak"
                                  ? "bg-red-500/20 border-red-500/50 text-red-300"
                                  : isDone
                                    ? "bg-white/15 border-white/25 text-white/80"
                                    : check?.skipped
                                      ? "bg-amber-500/10 border-amber-500/25 text-amber-300"
                                      : "border-white/10 text-white/25"
                          }`}
                        >
                          {i + 1}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Coaching Actions */}
                <div className="rounded-2xl border border-white/8 bg-white/3 p-4 mt-auto flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (hintCredits > 0) {
                        setHintCredits((c) => c - 1);
                        provideInstantHelp("manual");
                      }
                    }}
                    disabled={isChecking || hintCredits <= 0}
                    className="w-full py-2 rounded-xl text-xs font-bold bg-primary/12 border border-primary/25 text-primary hover:bg-primary/20 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Coach Hint ({hintCredits})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowIdealAnswer((s) => !s)}
                    aria-expanded={showIdealAnswer}
                    className="w-full py-1.5 rounded-xl text-[11px] font-bold bg-white/5 border border-white/10 text-white/65 hover:text-white transition-all"
                  >
                    {showIdealAnswer ? "Hide Sample Answer" : "View Sample Answer"}
                  </button>
                  {showIdealAnswer && (
                    <div className="mt-1 p-2.5 rounded-xl bg-black/35 border border-white/10 text-[11px] text-white/75 leading-relaxed">
                      {currentIdealSample}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={skipQuestion}
                    disabled={hintCredits <= 0 || currentQuestionIndex >= questions.length - 1}
                    className="w-full py-1.5 rounded-xl text-[10px] font-bold bg-white/3 border border-white/8 text-white/40 hover:text-white/75 hover:bg-white/5 transition-all disabled:opacity-25 disabled:cursor-not-allowed"
                  >
                    Skip Question (1 credit)
                  </button>
                </div>
              </aside>

              {/* CENTER PANEL: Audio-Reactive Call Orb + Inline Evaluation */}
              <main className="flex-1 flex flex-col items-center justify-between relative p-5 md:p-8 overflow-y-auto custom-scrollbar">
                <div className="w-full max-w-2xl text-center pt-1">
                  <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/35 mb-2">
                    {interviewDetails.jobRole} · {interviewDetails.focusArea}
                  </p>
                  <h1 className="text-xl md:text-2xl font-extrabold leading-snug text-white">
                    "{getQuestionText(questions[currentQuestionIndex])}"
                  </h1>
                </div>

                {/* Audio-Reactive Center Orb + 20-bar Spectrum */}
                <div className="flex flex-col items-center justify-center relative my-6 w-full">
                  <div
                    ref={orbRingRef}
                    aria-hidden="true"
                    className={`absolute w-44 h-44 rounded-full border-2 transition-colors duration-300 ${
                      isListening
                        ? "border-emerald-400/50 bg-emerald-500/10"
                        : isSpeaking
                          ? "border-violet-400/50 bg-violet-500/10"
                          : isChecking
                            ? "border-amber-400/45 bg-amber-500/10"
                            : "border-white/15 bg-white/3"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={toggleListening}
                    disabled={!isMicOn || isChecking}
                    aria-label={isListening ? "Pause microphone recording" : "Start speaking your answer"}
                    className={`relative z-10 w-32 h-32 rounded-full border-2 flex items-center justify-center transition-all duration-300 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 ${
                      isListening
                        ? "border-emerald-400 bg-emerald-500/20 shadow-[0_0_45px_rgba(16,185,129,0.35)]"
                        : isSpeaking
                          ? "border-violet-400 bg-violet-500/20 shadow-[0_0_40px_rgba(139,92,246,0.35)]"
                          : "border-white/20 bg-white/5 hover:border-primary/60 hover:bg-white/10"
                    } ${!isMicOn || isChecking ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`material-symbols-outlined text-5xl ${
                        isListening
                          ? "text-emerald-300"
                          : isSpeaking
                            ? "text-violet-300"
                            : isChecking
                              ? "text-amber-300"
                              : "text-white/80"
                      }`}
                    >
                      {isChecking
                        ? "hourglass_top"
                        : isSpeaking
                          ? "volume_up"
                          : isListening
                            ? "graphic_eq"
                            : "mic"}
                    </span>
                  </button>

                  {/* 20-bar real-time audio spectrum */}
                  <div
                    aria-hidden="true"
                    className="flex items-center justify-center gap-1 h-8 mt-5 w-56"
                  >
                    {Array.from({ length: SPECTRUM_BARS }).map((_, idx) => (
                      <div
                        key={idx}
                        ref={(el) => {
                          barElsRef.current[idx] = el;
                        }}
                        className={`w-1.5 h-full rounded-full origin-center transition-colors ${
                          isListening
                            ? "bg-emerald-400"
                            : isSpeaking
                              ? "bg-violet-400"
                              : "bg-white/15"
                        }`}
                        style={{ transform: "scaleY(0.14)" }}
                      />
                    ))}
                  </div>

                  <p className="mt-2.5 text-xs font-bold uppercase tracking-widest text-white/60">
                    {isChecking
                      ? "Evaluating response..."
                      : isSpeaking
                        ? `${persona.name} is speaking...`
                        : isListening
                          ? "Listening — Click or press Space to pause"
                          : "Click mic or press Space to speak"}
                  </p>
                </div>

                {/* Inline AI Evaluation Card */}
                <AnimatePresence>
                  {isCurrentEvaluated && answerCheck && (
                    <motion.div
                      key={`eval-${currentQuestionIndex}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="w-full max-w-2xl rounded-2xl border border-white/12 bg-white/5 backdrop-blur-md p-4 mb-4 text-left"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {answerCheck.verdict && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${verdictStyles(
                                answerCheck.verdict
                              )}`}
                            >
                              {answerCheck.verdict}
                            </span>
                          )}
                          {typeof answerCheck.score === "number" && (
                            <span className="text-xs font-bold text-white/80">
                              Score: {answerCheck.score}/10
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] uppercase tracking-wider text-white/40 font-bold">
                          {answerCheck.source === "ai" ? "AI Coaching" : "Automated Coaching"}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-white/85 leading-relaxed mb-2">
                        {answerCheck.feedback || answerCheck.encouragement}
                      </p>
                      {(answerCheck.good?.length > 0 || answerCheck.improve?.length > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] mt-2">
                          {answerCheck.good?.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-200/90">
                              <strong className="block text-[10px] uppercase tracking-wider mb-1">
                                Strengths
                              </strong>
                              {answerCheck.good[0]}
                            </div>
                          )}
                          {answerCheck.improve?.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200/90">
                              <strong className="block text-[10px] uppercase tracking-wider mb-1">
                                Next Level
                              </strong>
                              {answerCheck.improve[0]}
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Inline Submit Warnings + Primary CTA */}
                <div className="w-full max-w-xl flex flex-col items-center gap-3 pb-1">
                  <AnimatePresence>
                    {submitWarning === "empty" && (
                      <motion.p
                        key="warn-empty"
                        role="status"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="text-xs sm:text-sm text-amber-400 font-bold text-center"
                      >
                        Please speak or type your answer in the transcript before continuing.
                      </motion.p>
                    )}
                    {submitWarning === "short" && (
                      <motion.div
                        key="warn-short"
                        role="status"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex flex-col items-center gap-2"
                      >
                        <p className="text-xs sm:text-sm text-amber-400 font-bold text-center">
                          Your answer is under 10 words. Evaluate anyway?
                        </p>
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => setSubmitWarning(null)}
                            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-white/5 border border-white/10 text-white/75 hover:bg-white/10"
                          >
                            Keep speaking
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSubmitWarning("short-confirmed");
                              void handlePrimaryAction(true);
                            }}
                            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-500/20 border border-amber-500/35 text-amber-200 hover:bg-amber-500/30"
                          >
                            Evaluate anyway
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button
                    type="button"
                    onClick={() => void handlePrimaryAction()}
                    disabled={isChecking || isLoading}
                    className={`shine-hover w-full max-w-[280px] py-3.5 rounded-2xl font-bold shadow-lg transition-all disabled:opacity-50 flex justify-center items-center gap-2 ${
                      isCurrentEvaluated
                        ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/20 hover:scale-[1.02]"
                        : "bg-primary text-primary-foreground shadow-primary/20 hover:scale-[1.02]"
                    }`}
                  >
                    {isLoading
                      ? "Finishing..."
                      : isChecking
                        ? "Evaluating..."
                        : isCurrentEvaluated
                          ? currentQuestionIndex === questions.length - 1
                            ? "Complete & View Report"
                            : "Next Question"
                          : currentQuestionIndex === questions.length - 1
                            ? "Evaluate Final Answer"
                            : "Check Answer"}
                    <span aria-hidden="true" className="material-symbols-outlined text-lg">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </main>

              {/* RIGHT PANEL: Response Score, Delivery Metrics, Transcript / Log */}
              <aside className="w-full lg:w-[330px] flex-shrink-0 flex flex-col gap-3.5 p-4 border-t lg:border-t-0 lg:border-l border-white/5 lg:overflow-hidden">
                <div className="rounded-2xl border border-white/8 bg-white/3 p-4 flex flex-col items-center justify-center">
                  <ResponseGauge score={currentVibeScore} isAwaiting={isAwaitingVibe} />
                  <div className="w-full grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-white/8 text-center">
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-widest text-white/35">
                        Pace
                      </p>
                      <p className="text-xs font-bold text-white/85 mt-0.5">
                        {wpm > 0 ? `${wpm} WPM` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-widest text-white/35">
                        Fillers
                      </p>
                      <p
                        className={`text-xs font-bold mt-0.5 ${
                          fillerCount >= 4 ? "text-amber-400" : "text-emerald-400"
                        }`}
                      >
                        {fillerCount}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tabbed Transcript / Conversation Log */}
                <div className="rounded-2xl border border-white/8 bg-white/3 p-4 flex-1 flex flex-col min-h-[240px]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex bg-black/35 p-1 rounded-lg border border-white/5">
                      <button
                        type="button"
                        onClick={() => setRightTab("transcript")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                          rightTab === "transcript"
                            ? "bg-white/12 text-white"
                            : "text-white/45 hover:text-white/80"
                        }`}
                      >
                        Transcript
                      </button>
                      <button
                        type="button"
                        onClick={() => setRightTab("log")}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                          rightTab === "log"
                            ? "bg-white/12 text-white"
                            : "text-white/45 hover:text-white/80"
                        }`}
                      >
                        Session Log
                      </button>
                    </div>

                    {rightTab === "transcript" && currentAnswer && (
                      <button
                        type="button"
                        onClick={() => {
                          sttSessionRef.current = { final: "", interim: "" };
                          setCurrentAnswer("");
                          setFillerCount(0);
                        }}
                        className="text-[10px] font-bold uppercase tracking-wider text-white/40 hover:text-white/80"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {rightTab === "transcript" ? (
                    <>
                      <label htmlFor="voice-transcript-input" className="sr-only">
                        Live spoken transcript
                      </label>
                      <textarea
                        id="voice-transcript-input"
                        className="flex-1 w-full p-3.5 bg-black/25 rounded-xl border border-white/5 text-foreground/85 resize-none outline-none focus:ring-1 focus:ring-primary/50 text-[13px] leading-relaxed custom-scrollbar min-h-[120px]"
                        value={currentAnswer}
                        onChange={(e) => {
                          setCurrentAnswer(e.target.value);
                          sttSessionRef.current.final = e.target.value;
                          setFillerCount(countFillerWords(e.target.value));
                        }}
                        placeholder="Speak clearly or type here..."
                      />
                      <div className="flex items-center justify-between mt-2.5 px-1 text-[10px] font-bold text-white/45 uppercase tracking-wider">
                        <span>{currentAnswer.split(/\s+/).filter(Boolean).length} words</span>
                        <span>{formatTime(300 - timeLeft)} elapsed</span>
                      </div>
                      {questionRecordings[currentQuestionIndex] && (
                        <div className="mt-2.5 pt-2.5 border-t border-white/8">
                          <p className="text-[10px] uppercase tracking-wider font-bold text-white/40 mb-1">
                            Your Audio Clip
                          </p>
                          <audio
                            controls
                            src={questionRecordings[currentQuestionIndex]}
                            className="w-full h-8"
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1">
                      {questions.slice(0, currentQuestionIndex).length === 0 ? (
                        <p className="text-xs text-white/40 text-center py-8">
                          Completed turns will appear here.
                        </p>
                      ) : (
                        questions.slice(0, currentQuestionIndex).map((q, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-black/25 border border-white/5 space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-primary text-[10px] uppercase">
                                Q{idx + 1}
                              </span>
                              {answerChecks[idx]?.verdict && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${verdictStyles(
                                    answerChecks[idx].verdict
                                  )}`}
                                >
                                  {answerChecks[idx].verdict}
                                </span>
                              )}
                            </div>
                            <p className="text-white/80 font-medium">{getQuestionText(q)}</p>
                            <p className="text-white/50 line-clamp-3">
                              {answers[idx] || "Skipped / no transcript"}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Assistant Hint Callout */}
                <AnimatePresence>
                  {assistantHelp && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5"
                    >
                      <h2 className="text-amber-300 font-bold text-[10px] uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                        <span aria-hidden="true" className="material-symbols-outlined text-sm">
                          lightbulb
                        </span>
                        Coaching Hint
                      </h2>
                      <p className="text-xs text-amber-100/90 leading-relaxed">
                        {assistantHelp.approach}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </aside>
            </div>
          </motion.div>
        )}

        {/* ── FEEDBACK STAGE ── */}
        {interviewStage === "feedback" && (
          <motion.div
            key="feedback"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 overflow-y-auto p-4 md:p-8 flex flex-col items-center justify-start bg-background"
          >
            <div className="glass rounded-[2.5rem] p-8 md:p-12 shadow-premium max-w-5xl mx-auto w-full my-auto">
              <div className="flex flex-col items-center justify-center text-center mb-8">
                <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-5 ring-4 ring-emerald-500/10">
                  <span aria-hidden="true" className="material-symbols-outlined text-4xl text-emerald-400">
                    check_circle
                  </span>
                </div>
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-3">
                  Voice Interview Complete
                </h1>
                <p className="text-foreground/60 font-medium max-w-2xl text-sm md:text-base">
                  Reviewed by {persona.name} ({persona.title}). Here is your overall coaching report.
                </p>
              </div>

              {/* KPI Scorecard Strip */}
              {(() => {
                const answeredTotal = questions.filter((_, idx) => normalizeText(answers[idx]).length > 0).length;
                const evaluated = answerChecks.filter((c) => c && !c.skipped && typeof c.score === "number");
                const overall10 = evaluated.length
                  ? Math.round(evaluated.reduce((sum, c) => sum + c.score, 0) / questions.length)
                  : Number((feedback.match(/Score:\s*(\d+)\/10/i) || [])[1] || 0);
                const strongN = evaluated.filter((c) => String(c.verdict || "").toLowerCase() === "strong").length;
                const okayN = evaluated.filter((c) => ["okay", "solid"].includes(String(c.verdict || "").toLowerCase())).length;
                const weakN = evaluated.filter((c) => String(c.verdict || "").toLowerCase() === "weak").length;

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                    <div className="rounded-2xl bg-black/30 border border-white/10 p-5 text-center">
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-1">Overall Score</p>
                      <p className="text-3xl font-black text-white">
                        {overall10}<span className="text-base text-white/40 font-bold">/10</span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-black/30 border border-white/10 p-5 text-center">
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-1">Completion</p>
                      <p className="text-3xl font-black text-white">
                        {answeredTotal}<span className="text-base text-white/40 font-bold">/{questions.length}</span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-black/30 border border-white/10 p-5 flex flex-col items-center justify-center">
                      <p className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">Breakdown</p>
                      <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">{strongN} Strong</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">{okayN} Okay</span>
                        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30">{weakN} Weak</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="bg-secondary/30 rounded-3xl p-6 md:p-8 mb-8 border border-border/50">
                <h2 className="text-lg font-bold mb-5 flex items-center gap-2">
                  <span aria-hidden="true" className="material-symbols-outlined text-primary">
                    analytics
                  </span>
                  Performance Overview
                </h2>
                <StructuredFeedback feedback={feedback} />
              </div>

              {/* Complete Question-by-Question Review & Audio */}
              {questions.length > 0 && (
                <div className="bg-white/3 rounded-3xl p-6 mb-8 border border-white/10 space-y-4">
                  <h2 className="text-xs font-black uppercase tracking-widest text-white/55">
                    Question-by-Question Review & Audio
                  </h2>
                  {questions.map((q, idx) => {
                    const check = answerChecks[idx];
                    const userAns = normalizeText(answers[idx]);
                    const hasAudio = Boolean(questionRecordings[idx]);
                    const verdictLabel = check?.skipped
                      ? "Skipped"
                      : !userAns
                        ? "Unanswered"
                        : check?.verdict || "Recorded";
                    return (
                      <div
                        key={idx}
                        className="rounded-2xl bg-black/30 border border-white/8 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <p className="text-sm text-white font-semibold flex-1 min-w-[200px]">
                            <span className="text-primary font-black mr-2">Q{idx + 1}.</span>
                            {getQuestionText(q)}
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            {typeof check?.score === "number" && (
                              <span className="text-xs font-bold text-white/70">{check.score}/10</span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${verdictStyles(verdictLabel)}`}>
                              {verdictLabel}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs text-white/70 leading-relaxed bg-white/3 rounded-xl p-3 border border-white/5">
                          <span className="text-[10px] uppercase tracking-wider font-bold text-white/40 block mb-1">
                            Your Response
                          </span>
                          {userAns || "No spoken or written response recorded."}
                        </div>

                        {check?.feedback && (
                          <p className="text-xs text-white/75 leading-relaxed">
                            <strong className="text-violet-300">Coaching: </strong>
                            {check.feedback}
                          </p>
                        )}

                        {hasAudio && (
                          <audio controls src={questionRecordings[idx]} className="w-full h-8" />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className="shine-hover px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-bold shadow-lg shadow-primary/20 hover:scale-[1.03] active:scale-[0.98] transition-all"
                >
                  Back to Dashboard
                </button>
                {savedSessionId && (
                  <button
                    type="button"
                    onClick={() => navigate(`/session/${savedSessionId}`)}
                    className="px-8 py-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-bold hover:bg-cyan-500/20 transition-all flex items-center gap-2 justify-center hover:scale-[1.03]"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                      play_circle
                    </span>
                    View Detailed Replay
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Leave Interview Confirmation Modal */}
      {showExitModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-voice-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-zinc-950 border border-white/10 p-8 rounded-3xl text-center shadow-2xl relative"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 mb-4">
              <span aria-hidden="true" className="material-symbols-outlined text-2xl">
                logout
              </span>
            </div>
            <h2 id="leave-voice-title" className="text-xl font-bold text-white mb-2">
              Leave Voice Interview?
            </h2>
            <p className="text-sm text-white/55 mb-6 leading-relaxed">
              Are you sure you want to exit? Current progress will not be saved.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-white/85 transition-all flex-1"
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitModal(false);
                  stopSpeaking();
                  stopSpeechRecognition();
                  stopMic();
                  navigate("/dashboard");
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-red-500/20 border border-red-500/35 text-red-300 hover:bg-red-500/30 transition-all flex-1"
              >
                Yes, Leave
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default VoiceInterview;
