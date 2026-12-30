import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  HistoryIcon,
  MessageIcon,
  PlusIcon,
  TrashIcon,
} from "./ActionIcons";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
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
  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [question, setQuestion] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [pendingUserMsg, setPendingUserMsg] = useState<ChatMessage | null>(null);
  const [panelSize, setPanelSize] = useState<{ width: number; height: number } | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string>("");
  const listRef = useRef<HTMLDivElement>(null);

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
                  placeholder="Ask about your transport..."
                  autoComplete="off"
                />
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
