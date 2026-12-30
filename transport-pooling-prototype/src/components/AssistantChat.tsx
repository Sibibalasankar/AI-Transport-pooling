import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { usePrototypeData } from "../data/PrototypeDataContext";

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
  const load = data.loadRequests.find(
    (item) => item.id === activeTrip?.loadRequestId,
  );

  if (/track|where is|location|eta|arriv/.test(query)) {
    if (!activeTrip || !tracking || !journey) {
      return {
        text: "There isn't an in-transit trip with sample tracking right now. You can review your bookings for updates.",
        action: { label: "Open bookings", path: "/bookings" },
      };
    }

    return {
      text: `${load?.cargoLabel ?? "Your produce"} is marked in transit on ${journey.route[0]} to ${journey.route[journey.route.length - 1]}. The sample location is ${tracking.currentArea}, with an estimated ${tracking.eta}. This is not live GPS.`,
      action: {
        label: "Open trip map",
        path: `/tracking/${activeTrip.id}`,
      },
    };
  }

  if (/booking|reservation|trip status/.test(query)) {
    const pending = data.bookings.filter(
      (booking) => booking.status === "requested",
    ).length;
    const accepted = data.bookings.filter(
      (booking) => booking.status === "accepted",
    ).length;
    const inTransit = data.bookings.filter(
      (booking) => booking.status === "in_transit",
    ).length;

    return {
      text: `Your sample bookings show ${pending} request${pending === 1 ? "" : "s"} awaiting a provider, ${accepted} accepted trip${accepted === 1 ? "" : "s"}, and ${inTransit} trip${inTransit === 1 ? "" : "s"} in transit.`,
      action: { label: "View bookings", path: "/bookings" },
    };
  }

  if (/book|reserve|request space/.test(query)) {
    const available = data.journeys.filter(
      (item) => item.status === "open" && item.remainingCapacityKg > 0,
    ).length;

    return {
      text: `There are ${available} sample journeys with space to review. Choose a route and select Request space to create a pending request. It is not confirmed until a provider accepts it.`,
      action: { label: "Find transport", path: "/find-transport" },
    };
  }

  if (/load|cargo|produce|shipment/.test(query)) {
    const openLoads = data.loadRequests.filter(
      (item) => item.status === "open",
    ).length;

    return {
      text: `You have ${data.loadRequests.length} sample load requests, including ${openLoads} still open. You can review their routes, preferred dates, and status on My loads.`,
      action: { label: "View my loads", path: "/loads" },
    };
  }

  if (/route|transport|ride|vehicle|price|cost|available/.test(query)) {
    const openJourneys = data.journeys.filter(
      (item) => item.status === "open",
    );
    const examples = openJourneys
      .slice(0, 2)
      .map((item) => `${item.route[0]} to ${item.route[item.route.length - 1]}`)
      .join(" and ");

    return {
      text: `${openJourneys.length} sample journeys are listed${examples ? `, including ${examples}` : ""}. Prices and capacity are estimates; check route details before requesting space.`,
      action: { label: "Explore journeys", path: "/find-transport" },
    };
  }

  if (/help|hello|hi|what can you/.test(query)) {
    return {
      text: "I can help you find transport, review your loads and bookings, or open the map for a trip marked in transit. I use the sample information in this app; I don't contact providers or receive live GPS.",
      action: { label: "Browse the app", path: "/" },
    };
  }

  return {
    text: "I can help with finding rides, booking requests, load status, and trip tracking in this app. Try asking about a route, your bookings, or where your trip is.",
    action: { label: "Find transport", path: "/find-transport" },
  };
}

export default function AssistantChat() {
  const navigate = useNavigate();
  const data = usePrototypeData();
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! Ask me to find transport, check a booking, review a load, or track a trip.",
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [isOpen, messages]);

  function sendQuestion(text: string) {
    const trimmedQuestion = text.trim();
    if (!trimmedQuestion) return;

    const reply = assistantReply(trimmedQuestion, data);
    const now = Date.now();
    setMessages((current) => [
      ...current,
      {
        id: `user-${now}`,
        role: "user",
        text: trimmedQuestion,
      },
      {
        id: `assistant-${now}`,
        role: "assistant",
        text: reply.text,
        action: reply.action,
      },
    ]);
    setQuestion("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendQuestion(question);
  }

  return (
    <div className="assistant-widget">
      {isOpen && (
        <section
          className="assistant-panel"
          aria-label="Fieldfare assistant"
          aria-live="polite"
        >
          <header className="assistant-header">
            <span className="assistant-avatar" aria-hidden="true">
              F
            </span>
            <div>
              <strong>Fieldfare assistant</strong>
              <span>App help · sample information</span>
            </div>
            <button
              className="assistant-close"
              type="button"
              aria-label="Close assistant"
              onClick={() => setIsOpen(false)}
            >
              ×
            </button>
          </header>
          <div className="assistant-messages" ref={listRef}>
            {messages.map((message) => (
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
            {messages.length === 1 && (
              <div className="assistant-quick-questions">
                {quickQuestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => sendQuestion(item)}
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
              disabled={!question.trim()}
            >
              ↑
            </button>
          </form>
          <p className="assistant-disclaimer">
            Answers use sample app data; no real bookings or live tracking.
          </p>
        </section>
      )}
      <button
        className="assistant-launcher"
        type="button"
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close Fieldfare assistant" : "Ask Fieldfare"}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <span aria-hidden="true">×</span> : <span aria-hidden="true">✦</span>}
        {!isOpen && <span>Ask Fieldfare</span>}
      </button>
    </div>
  );
}
