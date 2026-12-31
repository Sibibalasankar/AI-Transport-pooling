import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  HistoryIcon,
  MessageIcon,
  MicIcon,
  MicOffIcon,
  PlusIcon,
  StopIcon,
  TrashIcon,
  WaveformIcon,
} from "./ActionIcons";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import { useToast } from "../components/ToastContext";
import type { AiDraftAction, CargoCategory } from "../models";
import { formatDateTime } from "../utils/format";

interface ChatAction {
  label: string;
  path: string;
}

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  action?: ChatAction;
  draftAction?: AiDraftAction;
}

const quickQuestions = [
  "How do I book a ride?",
  "Check my bookings",
  "Track my trip",
];

function assistantReply(
  question: string,
  data: ReturnType<typeof usePrototypeData>,
): { text: string; action?: ChatAction } {
  const query = question.toLowerCase();
  const activeTrip = data.bookings.find(
    (booking) =>
      booking.status === "in_transit" &&
      data.trackingUpdates.some((update) => update.bookingId === booking.id),
  );
  const tracking = data.trackingUpdates.find(
    (update) => update.bookingId === activeTrip?.id,
  );
  const journey = data.journeys.find(
    (item) => item.id === activeTrip?.journeyId,
  );

  if (/track|where is|location|eta|arriv/.test(query)) {
    if (!activeTrip || !tracking || !journey) {
      return {
        text: "There isn't an in-transit trip right now. You can review your bookings for updates.",
        action: { label: "Open bookings", path: "/bookings" },
      };
    }
    return {
      text: `Your trip is in transit on ${journey.route[0]} → ${journey.route[journey.route.length - 1]}.\n• Current area: ${tracking.currentArea}\n• ETA: ${tracking.eta}`,
      action: { label: "Open trip map", path: `/tracking/${activeTrip.id}` },
    };
  }

  return {
    text: "I can help with finding rides, booking requests, load status, and trip tracking.",
    action: { label: "Find transport", path: "/find-transport" },
  };
}

export default function AssistantChat() {
  const navigate = useNavigate();
  const data = usePrototypeData();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [question, setQuestion] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [liveTalkOpen, setLiveTalkOpen] = useState(false);
  const [liveMicMuted, setLiveMicMuted] = useState(false);
  const [livePhase, setLivePhase] = useState<
    "idle" | "listening" | "transcribing" | "thinking" | "speaking"
  >("idle");
  const [liveCaption, setLiveCaption] = useState("");
  const [waveLevels, setWaveLevels] = useState<number[]>([
    0.25, 0.4, 0.6, 0.8, 0.6, 0.4, 0.25,
  ]);
  const [executedDraftIds, setExecutedDraftIds] = useState<string[]>([]);
  const [pendingUserMsg, setPendingUserMsg] = useState<ChatMessage | null>(null);
  const [panelSize, setPanelSize] = useState<{ width: number; height: number } | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string>("");
  const listRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const liveTalkRef = useRef(false);
  const liveMicMutedRef = useRef(false);

  function stopWaveMonitor() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveLevels([0.25, 0.4, 0.6, 0.8, 0.6, 0.4, 0.25]);
  }

  function stopVoiceInput() {
    setIsListening(false);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Ignore already stopped recorder
      }
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    stopWaveMonitor();
  }

  function endLiveTalk() {
    liveTalkRef.current = false;
    liveMicMutedRef.current = false;
    setLiveMicMuted(false);
    setLiveTalkOpen(false);
    setLivePhase("idle");
    setLiveCaption("");
    stopVoiceInput();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function startLiveListeningTurn() {
    if (!liveTalkRef.current || liveMicMutedRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      showToast("Microphone recording is not supported in this browser.", "error");
      endLiveTalk();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!liveTalkRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];

      // Real-time audio amplitude wave + automatic silence detection (hands-free)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        const bins = new Uint8Array(analyser.frequencyBinCount);
        let heardSpeech = false;
        let lastSpeechAt = performance.now();

        const tick = () => {
          if (!liveTalkRef.current) return;
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i++) sum += bins[i];
          const avg = sum / Math.max(1, bins.length);

          if (avg > 20) {
            heardSpeech = true;
            lastSpeechAt = performance.now();
          } else if (
            heardSpeech &&
            performance.now() - lastSpeechAt > 1300 &&
            recorder.state === "recording"
          ) {
            recorder.stop();
            return;
          }

          const next = Array.from({ length: 7 }, (_, idx) => {
            const val = bins[idx + 1] ?? 0;
            return Math.max(0.2, Math.min(1, 0.2 + (val / 255) * 0.95));
          });
          setWaveLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopWaveMonitor();
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        audioChunksRef.current = [];
        if (!liveTalkRef.current || blob.size < 500) {
          if (liveTalkRef.current) setLivePhase("idle");
          return;
        }

        setLivePhase("transcribing");
        try {
          const audioDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ""));
            reader.onerror = () => reject(new Error("Read error"));
            reader.readAsDataURL(blob);
          });
          const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
          const tRes = await fetch(`${apiBase}/ai/transcribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioDataUrl, lang }),
          });
          if (!tRes.ok) throw new Error("Transcription failed.");
          const tData = (await tRes.json()) as { text?: string };
          const spokenText = tData.text?.trim();
          if (!spokenText) {
            if (liveTalkRef.current) {
              void startLiveListeningTurn();
            }
            return;
          }

          setLiveCaption(spokenText);
          setLivePhase("thinking");

          const convId = activeConversationId || `chat-${Date.now()}`;
          if (!activeConversationId) setActiveConversationId(convId);

          const cRes = await fetch(`${apiBase}/ai/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              question: spokenText,
              userId: data.activeUserId,
              conversationId: convId,
              lang,
            }),
          });
          if (!cRes.ok) throw new Error("AI reply failed.");
          const reply = (await cRes.json()) as {
            text?: string;
            conversationId?: string;
          };
          if (reply.conversationId) setActiveConversationId(reply.conversationId);
          await data.reloadData();

          const replyText = (reply.text ?? "").replace(/[•*]/g, "").trim();
          setLiveCaption(replyText);

          if (!liveTalkRef.current) return;

          if (typeof window !== "undefined" && "speechSynthesis" in window && replyText) {
            setLivePhase("speaking");
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(replyText);
            utter.lang = lang === "ta" ? "ta-IN" : "en-IN";
            utter.volume = 1.0;
            utter.rate = 1.0;
            utter.pitch = 1.05;
            const voices = window.speechSynthesis.getVoices();
            const preferred = voices.find((v) =>
              v.lang.toLowerCase().startsWith(lang === "ta" ? "ta" : "en"),
            );
            if (preferred) utter.voice = preferred;
            utter.onend = () => {
              if (liveTalkRef.current && !liveMicMutedRef.current) {
                void startLiveListeningTurn();
              } else if (liveTalkRef.current) {
                setLivePhase("idle");
              }
            };
            utter.onerror = () => {
              if (liveTalkRef.current) setLivePhase("idle");
            };
            window.speechSynthesis.speak(utter);
          } else {
            setLivePhase("idle");
          }
        } catch {
          if (liveTalkRef.current) {
            setLivePhase("idle");
            showToast("Could not complete live voice turn.", "error");
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setLivePhase("listening");
    } catch {
      showToast("Microphone access denied or unavailable.", "error");
      endLiveTalk();
    }
  }

  const conversations = useMemo(() => {
    const groups = new Map<
      string,
      { id: string; title: string; updatedAt: string; messages: ChatMessage[] }
    >();
    for (const msg of data.aiChats) {
      let group = groups.get(msg.conversationId);
      if (!group) {
        group = {
          id: msg.conversationId,
          title: msg.role === "user" ? msg.text : "Conversation",
          updatedAt: msg.createdAt,
          messages: [],
        };
        groups.set(msg.conversationId, group);
      }
      if (msg.role === "user" && group.title === "Conversation") {
        group.title = msg.text;
      }
      group.updatedAt = msg.createdAt;
      group.messages.push({
        id: msg.id,
        role: msg.role,
        text: msg.text,
        action: msg.action,
        draftAction: msg.draftAction,
      });
    }
    return [...groups.values()].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }, [data.aiChats]);

  useEffect(() => {
    if (!activeConversationId && conversations.length > 0) {
      setActiveConversationId(conversations[0].id);
    }
  }, [activeConversationId, conversations]);

  const activeMessages: ChatMessage[] = useMemo(() => {
    const found = conversations.find((c) => c.id === activeConversationId);
    if (found && found.messages.length > 0) return found.messages;
    return [
      {
        id: "welcome",
        role: "assistant",
        text:
          lang === "ta"
            ? "வணக்கம்! போக்குவரத்து, சுமைகள், முன்பதிவுகள் அல்லது கண்காணிப்பு குறித்து கேளுங்கள்."
            : "Hi! Ask me to find transport, check a booking, review a load, or track a trip.",
      },
    ];
  }, [activeConversationId, conversations, lang]);

  useEffect(() => {
    if (isOpen && !showHistory && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [isOpen, showHistory, activeMessages.length, pendingUserMsg, isThinking]);

  function startNewChat() {
    setActiveConversationId(`chat-${Date.now()}`);
    setPendingUserMsg(null);
    setShowHistory(false);
  }

  async function sendQuestion(text: string) {
    stopVoiceInput();
    const trimmedQuestion = text.trim();
    if (!trimmedQuestion || isThinking) return;

    const convId = activeConversationId || `chat-${Date.now()}`;
    if (!activeConversationId) setActiveConversationId(convId);

    setPendingUserMsg({
      id: `pending-${Date.now()}`,
      role: "user",
      text: trimmedQuestion,
    });
    setQuestion("");
    setIsThinking(true);

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
      const res = await fetch(`${apiBase}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmedQuestion,
          userId: data.activeUserId,
          conversationId: convId,
          lang,
        }),
      });
      if (res.ok) {
        const reply = (await res.json()) as { conversationId?: string };
        if (reply.conversationId) setActiveConversationId(reply.conversationId);
        await data.reloadData();
        setPendingUserMsg(null);
        return;
      }
    } catch {
      // Fallback handled below
    } finally {
      setIsThinking(false);
    }

    setPendingUserMsg(null);
    assistantReply(trimmedQuestion, data);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(question);
  }

  function startResize(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const panel = event.currentTarget.parentElement;
    const startWidth = panel?.offsetWidth ?? 440;
    const startHeight = panel?.offsetHeight ?? 600;

    function onMove(moveEvent: MouseEvent) {
      const nextWidth = Math.min(
        window.innerWidth - 24,
        Math.max(320, startWidth + (startX - moveEvent.clientX)),
      );
      const nextHeight = Math.min(
        window.innerHeight - 36,
        Math.max(380, startHeight + (startY - moveEvent.clientY)),
      );
      setPanelSize({ width: nextWidth, height: nextHeight });
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  return (
    <div className="assistant-widget">
      {isOpen && (
        <section
          className="assistant-panel"
          aria-label="Fieldfare assistant"
          aria-live="polite"
          style={
            panelSize
              ? { width: panelSize.width, height: panelSize.height }
              : undefined
          }
        >
          <button
            aria-label="Resize assistant window"
            className="assistant-resize-handle"
            onMouseDown={startResize}
            title="Drag to resize"
            type="button"
          />
          <header className="assistant-header">
            <span className="assistant-avatar" aria-hidden="true">
              F
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{t("ai.title")}</strong>
              <span>{t("ai.subtitle")}</span>
            </div>
            <button
              className={`assistant-header-btn${liveTalkOpen ? " assistant-header-btn--active" : ""}`}
              type="button"
              aria-label="Live voice conversation"
              title={lang === "ta" ? "நேரடி உரையாடல் (EN / தமிழ்)" : "Live Talk (EN / தமிழ்)"}
              onClick={() => {
                if (liveTalkOpen) {
                  endLiveTalk();
                } else {
                  setShowHistory(false);
                  setLiveTalkOpen(true);
                  liveTalkRef.current = true;
                  setLiveCaption("");
                  void startLiveListeningTurn();
                }
              }}
            >
              <WaveformIcon />
            </button>
            <button
              className="assistant-header-btn"
              type="button"
              aria-label={showHistory ? "Back to chat" : "Chat history"}
              title={showHistory ? "Back to chat" : `History (${conversations.length})`}
              onClick={() => {
                if (liveTalkOpen) endLiveTalk();
                setShowHistory((v) => !v);
              }}
            >
              {showHistory ? <MessageIcon /> : <HistoryIcon />}
            </button>
            <button
              className="assistant-header-btn"
              type="button"
              aria-label="New conversation"
              title="New chat"
              onClick={() => {
                if (liveTalkOpen) endLiveTalk();
                startNewChat();
              }}
            >
              <PlusIcon />
            </button>
            <button
              className="assistant-close"
              type="button"
              aria-label="Close assistant"
              onClick={() => {
                endLiveTalk();
                setIsOpen(false);
              }}
            >
              ×
            </button>
          </header>

          {liveTalkOpen ? (
            <div className="assistant-live-panel">
              <span className="assistant-live-badge">
                {lang === "ta" ? "தமிழ் நேரடி உரையாடல்" : "Live Voice · EN / தமிழ்"}
              </span>
              <div className="assistant-orb-stage">
                <span
                  aria-hidden="true"
                  className={`assistant-orb-halo assistant-orb-halo--${livePhase}`}
                />
                <span
                  aria-hidden="true"
                  className={`assistant-orb-ring assistant-orb-ring--${livePhase}`}
                />
                <button
                  aria-label="Interrupt or speak"
                  className={`assistant-voice-orb assistant-voice-orb--${livePhase}${liveMicMuted ? " assistant-voice-orb--muted" : ""}`}
                  onClick={() => {
                    if (livePhase === "speaking") {
                      window.speechSynthesis?.cancel();
                      if (!liveMicMutedRef.current) {
                        void startLiveListeningTurn();
                      } else {
                        setLivePhase("idle");
                      }
                    } else if (livePhase === "idle" && !liveMicMutedRef.current) {
                      void startLiveListeningTurn();
                    }
                  }}
                  type="button"
                >
                  <div
                    aria-label="Voice activity wave"
                    className={`assistant-wave assistant-wave--${livePhase}`}
                  >
                    {waveLevels.map((level, idx) => (
                      <span
                        className="assistant-wave-bar"
                        key={idx}
                        style={{
                          transform: `scaleY(${livePhase === "listening" ? level : undefined})`,
                        }}
                      />
                    ))}
                  </div>
                </button>
              </div>
              <strong className="assistant-live-status">
                {liveMicMuted && livePhase !== "speaking" && livePhase !== "thinking"
                  ? lang === "ta"
                    ? "மைக் ஒலியடக்கப்பட்டது"
                    : "Mic muted"
                  : livePhase === "listening"
                    ? lang === "ta"
                      ? "கேட்கிறது… இயல்பாகப் பேசுங்கள்"
                      : "Listening… speak naturally"
                    : livePhase === "transcribing"
                      ? lang === "ta"
                        ? "புரிந்துகொள்கிறது…"
                        : "Understanding…"
                      : livePhase === "thinking"
                        ? lang === "ta"
                          ? "பதில் தயாராகிறது…"
                          : "Thinking…"
                        : livePhase === "speaking"
                          ? lang === "ta"
                            ? "பேசுகிறது… (நிறுத்த தட்டவும்)"
                            : "Speaking… (tap orb to interrupt)"
                          : lang === "ta"
                            ? "பேச தயாராக உள்ளது"
                            : "Ready"}
              </strong>
              <div className="assistant-live-bottom">
                {liveCaption && (
                  <div className="assistant-live-subtitle" aria-live="polite">
                    <p>{liveCaption}</p>
                  </div>
                )}
                <div className="assistant-live-actions">
                  <button
                    aria-label={liveMicMuted ? "Turn microphone on" : "Mute microphone"}
                    className={`assistant-live-mic-btn${liveMicMuted ? " assistant-live-mic-btn--muted" : ""}`}
                    onClick={() => {
                      const nextMuted = !liveMicMutedRef.current;
                      liveMicMutedRef.current = nextMuted;
                      setLiveMicMuted(nextMuted);
                      if (nextMuted) {
                        stopVoiceInput();
                        if (livePhase === "listening") setLivePhase("idle");
                      } else if (livePhase === "idle") {
                        void startLiveListeningTurn();
                      }
                    }}
                    title={liveMicMuted ? "Unmute mic" : "Mute mic"}
                    type="button"
                  >
                    {liveMicMuted ? <MicOffIcon /> : <MicIcon />}
                  </button>
                  <button
                    aria-label={lang === "ta" ? "அழைப்பை நிறுத்து" : "End live talk"}
                    className="assistant-live-end-btn"
                    onClick={endLiveTalk}
                    title={lang === "ta" ? "நிறுத்து" : "End"}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>
          ) : showHistory ? (
            <div className="assistant-messages">
              {conversations.length === 0 ? (
                <p className="muted-copy" style={{ textAlign: "center", marginTop: 40 }}>
                  No saved conversations yet.
                </p>
              ) : (
                conversations.map((conv) => (
                  <div
                    className={`assistant-history-item${conv.id === activeConversationId ? " assistant-history-item--active" : ""}`}
                    key={conv.id}
                  >
                    <button
                      className="assistant-history-main"
                      type="button"
                      onClick={() => {
                        setActiveConversationId(conv.id);
                        setShowHistory(false);
                      }}
                    >
                      <strong>{conv.title}</strong>
                      <span>
                        {conv.messages.length} msgs · {formatDateTime(conv.updatedAt)}
                      </span>
                    </button>
                    <button
                      aria-label="Delete conversation"
                      className="assistant-history-del"
                      title="Delete"
                      type="button"
                      onClick={() => void data.deleteAiConversation(conv.id)}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="assistant-messages" ref={listRef}>
                {activeMessages.map((message) => (
                  <article
                    className={`assistant-message assistant-message--${message.role}`}
                    key={message.id}
                  >
                    <p>{message.text}</p>
                    {message.action && (
                      <button
                        className="assistant-action"
                        type="button"
                        onClick={() => navigate(message.action!.path)}
                      >
                        {message.action.label}
                        <span aria-hidden="true"> →</span>
                      </button>
                    )}
                    {message.draftAction && (
                      <div className="assistant-draft-card">
                        <p className="assistant-draft-summary">
                          {message.draftAction.summary}
                        </p>
                        <button
                          className="assistant-action"
                          disabled={executedDraftIds.includes(message.id)}
                          type="button"
                          onClick={async () => {
                            const draft = message.draftAction!;
                            try {
                              if (draft.type === "create_load") {
                                const p = draft.payload;
                                await data.createLoad({
                                  pickup: String(p.pickup ?? "Thanjavur"),
                                  destination: String(p.destination ?? "Chennai"),
                                  cargoLabel: String(p.cargoLabel ?? "Fresh produce"),
                                  cargoCategory: (["vegetables", "grains", "fruit", "mixed"].includes(String(p.cargoCategory))
                                    ? String(p.cargoCategory)
                                    : "vegetables") as CargoCategory,
                                  weightKg: Math.max(10, Number(p.weightKg ?? 100)),
                                  budget: Math.max(100, Number(p.budget ?? 1000)),
                                  requestedDate: String(
                                    p.requestedDate ??
                                      new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
                                  ),
                                });
                                showToast("Load posted from AI assistant.", "success");
                              } else if (draft.type === "create_booking") {
                                const p = draft.payload;
                                const targetJourney = data.journeys.find(
                                  (j) => j.id === String(p.journeyId ?? ""),
                                );
                                if (!targetJourney) {
                                  throw new Error("Matching journey was not found.");
                                }
                                await data.createBooking(targetJourney, {
                                  weightKg: Math.max(10, Number(p.weightKg ?? 100)),
                                });
                                showToast("Booking created from AI assistant.", "success");
                              }
                              setExecutedDraftIds((prev) => [...prev, message.id]);
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : "Could not complete AI action.",
                                "error",
                              );
                            }
                          }}
                        >
                          {executedDraftIds.includes(message.id)
                            ? t("ai.confirmed")
                            : message.draftAction.label}
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {pendingUserMsg && (
                  <article className="assistant-message assistant-message--user">
                    <p>{pendingUserMsg.text}</p>
                  </article>
                )}
                {isThinking && (
                  <article
                    aria-label="Assistant is typing"
                    className="assistant-message assistant-message--assistant"
                  >
                    <div className="assistant-typing-dots">
                      <span />
                      <span />
                      <span />
                    </div>
                  </article>
                )}
                {activeMessages.length === 1 && (
                  <div className="assistant-quick-questions">
                    {quickQuestions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => void sendQuestion(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <form className="assistant-form" onSubmit={handleSubmit}>
                <label className="sr-only" htmlFor="assistant-question">
                  Ask about transport, loads, bookings, or tracking
                </label>
                <input
                  id="assistant-question"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder={
                    isListening
                      ? t("ai.listening")
                      : isTranscribing
                        ? t("ai.transcribing")
                        : t("ai.placeholder")
                  }
                  autoComplete="off"
                />
                <button
                  aria-label={isListening ? "Stop voice input" : "Voice input"}
                  className={`assistant-mic-btn${isListening ? " assistant-mic-btn--active" : ""}`}
                  disabled={isTranscribing}
                  title={isListening ? "Stop recording" : "Speak (EN / தமிழ்)"}
                  type="button"
                  onClick={async () => {
                    if (isListening) {
                      stopVoiceInput();
                      return;
                    }
                    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
                      showToast("Microphone recording is not supported in this browser.", "error");
                      return;
                    }
                    try {
                      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                      mediaStreamRef.current = stream;
                      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
                        ? "audio/webm"
                        : MediaRecorder.isTypeSupported("audio/mp4")
                          ? "audio/mp4"
                          : "";
                      const recorder = mimeType
                        ? new MediaRecorder(stream, { mimeType })
                        : new MediaRecorder(stream);
                      audioChunksRef.current = [];

                      recorder.ondataavailable = (e) => {
                        if (e.data && e.data.size > 0) {
                          audioChunksRef.current.push(e.data);
                        }
                      };

                      recorder.onstop = async () => {
                        stream.getTracks().forEach((t) => t.stop());
                        mediaStreamRef.current = null;
                        const blob = new Blob(audioChunksRef.current, {
                          type: recorder.mimeType || "audio/webm",
                        });
                        audioChunksRef.current = [];
                        if (blob.size < 500) return;

                        setIsTranscribing(true);
                        try {
                          const audioDataUrl = await new Promise<string>((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () => resolve(String(reader.result ?? ""));
                            reader.onerror = () => reject(new Error("Could not read audio."));
                            reader.readAsDataURL(blob);
                          });
                          const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
                          const res = await fetch(`${apiBase}/ai/transcribe`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ audioDataUrl, lang }),
                          });
                          if (!res.ok) throw new Error("Transcription failed.");
                          const result = (await res.json()) as { text?: string };
                          if (result.text) {
                            setQuestion((prev) =>
                              prev.trim() ? `${prev.trim()} ${result.text}` : result.text!,
                            );
                          } else {
                            showToast("Could not hear speech clearly. Please try again.", "error");
                          }
                        } catch {
                          showToast("Could not transcribe voice recording.", "error");
                        } finally {
                          setIsTranscribing(false);
                        }
                      };

                      mediaRecorderRef.current = recorder;
                      recorder.start();
                      setIsListening(true);
                    } catch {
                      showToast("Microphone access denied or unavailable.", "error");
                    }
                  }}
                >
                  {isListening ? <StopIcon /> : <MicIcon />}
                </button>
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!question.trim() || isThinking}
                >
                  ↑
                </button>
              </form>
              <p className="assistant-disclaimer">
                {t("ai.disclaimer")}
              </p>
            </>
          )}
        </section>
      )}
      {!isOpen && (
        <button
          className="assistant-launcher"
          type="button"
          aria-expanded={isOpen}
          aria-label="Ask Fieldfare"
          onClick={() => setIsOpen(true)}
        >
          <span aria-hidden="true">✦</span>
          <span>{t("ai.askFieldfare")}</span>
        </button>
      )}
    </div>
  );
}
