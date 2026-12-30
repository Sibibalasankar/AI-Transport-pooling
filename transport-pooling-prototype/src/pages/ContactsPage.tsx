import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageIcon, PhoneIcon } from "../components/ActionIcons";
import StatusPill from "../components/StatusPill";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import { formatTime } from "../utils/format";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function toTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export default function ContactsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { users, messages, activeUserId, sendMessage } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const otherUsers = users.filter((user) => user.id !== activeUserId);
  const filteredUsers = otherUsers.filter((user) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      user.name.toLowerCase().includes(q) ||
      user.phone.toLowerCase().includes(q) ||
      user.homeRegion.toLowerCase().includes(q) ||
      user.role.toLowerCase().includes(q)
    );
  });

  const requestedUserId = searchParams.get("user");
  const selectedUser = requestedUserId
    ? otherUsers.find((user) => user.id === requestedUserId) ?? null
    : null;

  const threadMessages = selectedUser
    ? messages.filter(
        (msg) =>
          (msg.senderId === activeUserId &&
            msg.recipientId === selectedUser.id) ||
          (msg.senderId === selectedUser.id && msg.recipientId === activeUserId),
      )
    : [];

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [threadMessages.length, selectedUser?.id]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUser || !draft.trim()) return;
    setIsSending(true);
    try {
      await sendMessage(selectedUser.id, draft.trim());
      setDraft("");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not send message.",
        "error",
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t("nav.contacts")}</p>
          <h1>{t("contacts.title")}</h1>
          <p className="intro-copy">
            {t("contacts.intro")}
          </p>
        </div>
      </div>

      {selectedUser ? (
        <section className="panel contacts-chat" aria-label="Direct messages">
          <header className="chat-header">
            <div className="chat-header-user">
              <button
                className="button button--quiet"
                onClick={() => setSearchParams({})}
                type="button"
              >
                ← Back
              </button>
              <span className="account-avatar" aria-hidden="true">
                {selectedUser.photoUrl ? (
                  <img
                    className="avatar-img"
                    src={selectedUser.photoUrl}
                    alt={selectedUser.name}
                  />
                ) : (
                  getInitials(selectedUser.name)
                )}
              </span>
              <div>
                <h2>{selectedUser.name}</h2>
                <span>
                  {selectedUser.role} · {selectedUser.phone} ·{" "}
                  {selectedUser.homeRegion}
                </span>
              </div>
            </div>
            <a
              aria-label={`${t("action.call")} ${selectedUser.name}`}
              className="icon-button"
              href={toTelHref(selectedUser.phone)}
              title={`${t("action.call")} ${selectedUser.phone}`}
            >
              <PhoneIcon />
            </a>
          </header>

          <div className="chat-messages" ref={listRef}>
            {threadMessages.length === 0 ? (
              <p className="chat-empty">
                No messages with {selectedUser.name} yet. Start the conversation
                below.
              </p>
            ) : (
              threadMessages.map((msg) => {
                const isMine = msg.senderId === activeUserId;
                return (
                  <article
                    className={`chat-bubble ${isMine ? "chat-bubble--mine" : "chat-bubble--theirs"}`}
                    key={msg.id}
                  >
                    <p>{msg.text}</p>
                    <span>{formatTime(msg.createdAt)}</span>
                  </article>
                );
              })
            )}
          </div>

          <form className="chat-form" onSubmit={handleSend}>
            <label className="sr-only" htmlFor="chat-input">
              Message {selectedUser.name}
            </label>
            <input
              id="chat-input"
              placeholder={`Message ${selectedUser.name}...`}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              autoComplete="off"
            />
            <button
              className="button"
              type="submit"
              disabled={isSending || !draft.trim()}
            >
              {isSending ? "…" : t("action.send")}
            </button>
          </form>
        </section>
      ) : (
        <section className="panel contacts-directory" aria-label="User directory">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">{t("contacts.allUsers")}</p>
              <h2>{t("contacts.allUsers")}</h2>
            </div>
            <span className="results-count">{filteredUsers.length}</span>
          </div>
          <div className="field" style={{ marginBottom: 12 }}>
            <label className="sr-only" htmlFor="contacts-search">
              {t("contacts.search")}
            </label>
            <input
              id="contacts-search"
              placeholder={t("contacts.search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="contacts-list">
            {filteredUsers.map((user) => {
              const userMsgs = messages.filter(
                (msg) =>
                  (msg.senderId === activeUserId &&
                    msg.recipientId === user.id) ||
                  (msg.senderId === user.id && msg.recipientId === activeUserId),
              );
              const lastMsg = userMsgs[userMsgs.length - 1];
              return (
                <article
                  className="contact-card"
                  key={user.id}
                  onClick={() => setSearchParams({ user: user.id })}
                  style={{ cursor: "pointer" }}
                >
                  <div className="contact-card-top">
                    <span className="account-avatar" aria-hidden="true">
                      {user.photoUrl ? (
                        <img
                          className="avatar-img"
                          src={user.photoUrl}
                          alt={user.name}
                        />
                      ) : (
                        getInitials(user.name)
                      )}
                    </span>
                    <div className="contact-card-info">
                      <div className="contact-card-name">
                        <strong>{user.name}</strong>
                        <StatusPill
                          status={user.role === "driver" ? "active" : "open"}
                        />
                      </div>
                      <span className="table-subtext">
                        {lastMsg
                          ? lastMsg.text
                          : `${user.phone} · ${user.homeRegion}`}
                      </span>
                    </div>
                    <div
                      className="role-action-row"
                      style={{ marginTop: 0 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        aria-label={`${t("action.call")} ${user.name}`}
                        className="icon-button"
                        href={toTelHref(user.phone)}
                        title={`${t("action.call")} ${user.phone}`}
                      >
                        <PhoneIcon />
                      </a>
                      <button
                        aria-label={`${t("action.message")} ${user.name}`}
                        className="icon-button"
                        title={t("action.message")}
                        type="button"
                        onClick={() => setSearchParams({ user: user.id })}
                      >
                        <MessageIcon />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {filteredUsers.length === 0 && (
              <p className="muted-copy">No matching users found.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
