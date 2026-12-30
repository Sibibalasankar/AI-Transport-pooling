import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  HistoryIcon,
  MessageIcon,
  MicIcon,
  PlusIcon,
  StopIcon,
  TrashIcon,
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
  const { lang } = useLanguage();
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [question, setQuestion] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [executedDraftIds, setExecutedDraftIds] = useState<string[]>([]);
  const [pendingUserMsg, setPendingUserMsg] = useState<ChatMessage | null>(null);
  const [panelSize, setPanelSize] = useState<{ width: number; height: number } | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string>("");
  const listRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);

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
              <strong>Fieldfare assistant</strong>
              <span>AI transport assistant · EN / தமிழ்</span>
            </div>
            <button
              className="assistant-header-btn"
              type="button"
              aria-label={showHistory ? "Back to chat" : "Chat history"}
              title={showHistory ? "Back to chat" : `History (${conversations.length})`}
              onClick={() => setShowHistory((v) => !v)}
            >
              {showHistory ? <MessageIcon /> : <HistoryIcon />}
            </button>
            <button
              className="assistant-header-btn"
              type="button"
              aria-label="New conversation"
              title="New chat"
              onClick={startNewChat}
            >
              <PlusIcon />
            </button>
            <button
              className="assistant-close"
              type="button"
              aria-label="Close assistant"
              onClick={() => setIsOpen(false)}
            >
              ×
            </button>
          </header>

          {showHistory ? (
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
                            ? "Confirmed ✓"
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
                      ? "Listening… click stop when done"
                      : isTranscribing
                        ? "Transcribing voice…"
                        : "Ask about your transport..."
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
                Conversations are saved to your Fieldfare history.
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
          <span>Ask Fieldfare</span>
        </button>
      )}
    </div>
  );
}
