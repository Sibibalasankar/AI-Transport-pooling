import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import { MessageIcon, PhoneIcon, TrashIcon } from "../components/ActionIcons";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { Booking, BookingStatus } from "../models";
import { formatDateTime, formatMoney } from "../utils/format";

export default function BookingsPage() {
  const {
    activeRole,
    activeDriver,
    bookings,
    journeys,
    loadRequests,
    users,
    vehicles,
    updateBookingStatus,
    payBooking,
    rateBooking,
    deleteBooking,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [payingBooking, setPayingBooking] = useState<Booking | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "cash">("upi");
  const [ratingBooking, setRatingBooking] = useState<Booking | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingReview, setRatingReview] = useState("");
  const payDialogRef = useRef<HTMLDialogElement>(null);
  const rateDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = payDialogRef.current;
    if (!dialog) return;
    if (payingBooking && !dialog.open) dialog.showModal();
    if (!payingBooking && dialog.open) dialog.close();
  }, [payingBooking]);

  useEffect(() => {
    const dialog = rateDialogRef.current;
    if (!dialog) return;
    if (ratingBooking && !dialog.open) dialog.showModal();
    if (!ratingBooking && dialog.open) dialog.close();
  }, [ratingBooking]);

  function printReceipt(booking: Booking) {
    const journey = journeys.find((j) => j.id === booking.journeyId);
    const load = loadRequests.find((l) => l.id === booking.loadRequestId);
    const driver = users.find((u) => u.id === journey?.driverId);
    const win = window.open("", "_blank", "width=640,height=720");
    if (!win) {
      showToast("Allow popups to view the printable receipt.", "error");
      return;
    }
    win.document.write(`<!doctype html><html><head><title>Fieldfare Receipt ${booking.id.slice(-8)}</title>
      <style>body{font-family:system-ui,sans-serif;padding:32px;color:#1b281e;max-width:560px;margin:auto}
      h1{font-size:22px;margin:0 0 4px} .sub{color:#5d6c60;margin:0 0 24px;font-size:13px}
      table{width:100%;border-collapse:collapse;margin-top:16px} td{padding:10px 0;border-bottom:1px solid #e4ebe2;font-size:14px}
      td:last-child{text-align:right;font-weight:600} .total td{font-size:16px;border-top:2px solid #234d30;border-bottom:none;padding-top:14px}</style>
      </head><body>
      <h1>Fieldfare Transport Receipt</h1>
      <p class="sub">Booking #${booking.id.slice(-8)} · ${formatDateTime(booking.requestedAt)}</p>
      <table>
        <tr><td>Route</td><td>${journey ? `${journey.route[0]} → ${journey.route[journey.route.length - 1]}` : "—"}</td></tr>
        <tr><td>Produce</td><td>${load?.cargoLabel ?? "Agricultural cargo"}</td></tr>
        <tr><td>Weight</td><td>${booking.weightKg} kg</td></tr>
        <tr><td>Driver</td><td>${driver?.name ?? "Provider"}</td></tr>
        <tr><td>Status</td><td>${booking.status.replace("_", " ")}</td></tr>
        <tr><td>Payment</td><td>${booking.paymentStatus === "paid" ? `Paid (${(booking.paymentMethod ?? "upi").toUpperCase()})` : "Pending"}</td></tr>
        <tr class="total"><td>Total Contribution</td><td>${formatMoney(booking.priceEstimate)}</td></tr>
      </table>
      <script>window.print();</script></body></html>`);
    win.document.close();
  }

  const visibleBookings =
    activeRole === "driver" && activeDriver
      ? bookings.filter((booking) => {
          const journey = journeys.find((item) => item.id === booking.journeyId);
          return !journey || journey.driverId === activeDriver.id;
        })
      : bookings;

  async function handleStatusUpdate(bookingId: string, status: BookingStatus) {
    try {
      await updateBookingStatus(bookingId, status);
      showToast(`Booking updated to ${status.replace("_", " ")}.`, "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not update booking.",
        "error",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            {activeRole === "driver" ? "Driver pickups" : "Trip coordination"}
          </p>
          <h1>
            {activeRole === "driver"
              ? t("bookings.driverTitle")
              : t("bookings.farmerTitle")}
          </h1>
          <p className="intro-copy">
            {activeRole === "driver"
              ? "Review farmer space requests for your routes and update trip progress."
              : "Review space requests and follow the status of your transport."}
          </p>
        </div>
      </div>
      <div className="section-title-row">
        <h2>
          {activeRole === "driver" ? "Route pickup requests" : "Your bookings"}
        </h2>
        <span className="results-count">{visibleBookings.length} total</span>
      </div>
      <div className="booking-list">
        {visibleBookings.map((booking) => {
          const journey = journeys.find(
            (item) => item.id === booking.journeyId,
          );
          const load = loadRequests.find(
            (item) => item.id === booking.loadRequestId,
          );
          const driver = users.find((user) => user.id === journey?.driverId);
          const vehicle = vehicles.find((item) => item.id === journey?.vehicleId);

          return (
            <article className="booking-card" key={booking.id}>
              <div className="booking-top">
                <div>
                  <p className="eyebrow">Booking {booking.id.slice(-8)}</p>
                  <h3>
                    {journey
                      ? `${journey.route[0]} → ${journey.route[journey.route.length - 1]}`
                      : "Journey details unavailable"}
                  </h3>
                </div>
                <StatusPill status={booking.status} />
              </div>
              <div className="booking-details">
                <div>
                  <span className="detail-label">Produce</span>
                  <strong>{load?.cargoLabel ?? "New space request"}</strong>
                </div>
                <div>
                  <span className="detail-label">Requested space</span>
                  <strong>{booking.weightKg.toLocaleString("en-IN")} kg</strong>
                </div>
                <div>
                  <span className="detail-label">Driver</span>
                  <div className="card-media-row">
                    {driver?.photoUrl && (
                      <img
                        className="card-avatar-thumb"
                        src={driver.photoUrl}
                        alt={driver.name}
                      />
                    )}
                    <strong>{driver?.name ?? "Provider"}</strong>
                    {driver?.phone && (
                      <>
                        <a
                          aria-label={`${t("action.call")} ${driver.name}`}
                          className="icon-button"
                          href={`tel:${driver.phone.replace(/[^\d+]/g, "")}`}
                          title={`${t("action.call")} ${driver.phone}`}
                        >
                          <PhoneIcon />
                        </a>
                        <Link
                          aria-label={`${t("action.message")} ${driver.name}`}
                          className="icon-button"
                          title={t("action.message")}
                          to={`/contacts?user=${encodeURIComponent(driver.id)}`}
                        >
                          <MessageIcon />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
                {vehicle && (
                  <div>
                    <span className="detail-label">Vehicle</span>
                    <div className="card-media-row">
                      {vehicle.photoUrl && (
                        <img
                          className="card-vehicle-thumb"
                          src={vehicle.photoUrl}
                          alt={vehicle.vehicleType}
                        />
                      )}
                      <strong>{vehicle.vehicleType}</strong>
                    </div>
                  </div>
                )}
                <div>
                  <span className="detail-label">Estimated contribution</span>
                  <strong>{formatMoney(booking.priceEstimate)}</strong>
                  <span
                    className="detail-label"
                    style={{
                      display: "block",
                      marginTop: 4,
                      color: booking.paymentStatus === "paid" ? "#234d30" : "#9a5b13",
                    }}
                  >
                    {booking.paymentStatus === "paid"
                      ? `${t("bookings.paid")} (${(booking.paymentMethod ?? "upi").toUpperCase()}) ✓`
                      : t("bookings.paymentPending")}
                  </span>
                </div>
                {booking.deliveryOtp &&
                  (booking.status === "accepted" || booking.status === "in_transit") && (
                    <div>
                      <span className="detail-label">{t("bookings.deliveryPin")}</span>
                      <strong style={{ letterSpacing: 2 }}>{booking.deliveryOtp}</strong>
                    </div>
                  )}
                {booking.rating && (
                  <div>
                    <span className="detail-label">{t("bookings.tripRating")}</span>
                    <strong>{"★".repeat(booking.rating)} ({booking.rating}/5)</strong>
                  </div>
                )}
              </div>
              <div className="booking-bottom">
                <span>
                  Requested {formatDateTime(booking.requestedAt)}
                  {journey && ` · Departure ${formatDateTime(journey.departureAt)}`}
                </span>
                {booking.status === "requested" && (
                  <span className="pending-copy">
                    Waiting for provider review; not confirmed
                  </span>
                )}
              </div>
              {booking.status === "in_transit" && (
                <Link
                  className="button button--quiet booking-track-link"
                  to={`/tracking/${booking.id}`}
                >
                  {t("action.trackTrip")}
                </Link>
              )}
              {booking.status === "cancelled" && (
                <div className="role-action-row">
                  <button
                    aria-label="Delete booking"
                    className="icon-button icon-button--danger"
                    title="Delete"
                    type="button"
                    onClick={() =>
                      void deleteBooking(booking.id)
                        .then(() => showToast("Booking deleted.", "success"))
                        .catch((error) =>
                          showToast(
                            error instanceof Error
                              ? error.message
                              : "Could not delete booking.",
                            "error",
                          ),
                        )
                    }
                  >
                    <TrashIcon />
                  </button>
                </div>
              )}
              {activeRole === "farmer" && booking.status === "requested" && (
                <div className="role-action-row">
                  <button
                    className="button button--quiet"
                    type="button"
                    onClick={() =>
                      void handleStatusUpdate(booking.id, "cancelled")
                    }
                  >
                    Cancel request
                  </button>
                </div>
              )}
              <div className="role-action-row">
                {activeRole === "farmer" &&
                  booking.paymentStatus !== "paid" &&
                  (booking.status === "accepted" ||
                    booking.status === "in_transit" ||
                    booking.status === "completed") && (
                    <button
                      className="button"
                      type="button"
                      onClick={() => {
                        setPaymentMethod("upi");
                        setPayingBooking(booking);
                      }}
                    >
                      {t("bookings.pay")} {formatMoney(booking.priceEstimate)}
                    </button>
                  )}
                {activeRole === "farmer" &&
                  booking.status === "completed" &&
                  !booking.rating && (
                    <button
                      className="button button--quiet"
                      type="button"
                      onClick={() => {
                        setRatingStars(5);
                        setRatingReview("");
                        setRatingBooking(booking);
                      }}
                    >
                      {t("bookings.rateTrip")}
                    </button>
                  )}
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={() => printReceipt(booking)}
                >
                  {t("bookings.receipt")}
                </button>
              </div>
              {activeRole === "driver" && (
                <div className="role-action-row">
                  {booking.status === "requested" && (
                    <>
                      <button
                        className="button"
                        type="button"
                        onClick={() =>
                          void handleStatusUpdate(booking.id, "accepted")
                        }
                      >
                        {t("bookings.accept")}
                      </button>
                      <button
                        className="button button--quiet"
                        type="button"
                        onClick={() =>
                          void handleStatusUpdate(booking.id, "cancelled")
                        }
                      >
                        {t("bookings.decline")}
                      </button>
                    </>
                  )}
                  {booking.status === "accepted" && (
                    <button
                      className="button"
                      type="button"
                      onClick={() =>
                        void handleStatusUpdate(booking.id, "in_transit")
                      }
                    >
                      {t("journeys.startTransit")}
                    </button>
                  )}
                  {booking.status === "in_transit" && (
                    <button
                      className="button"
                      type="button"
                      onClick={() =>
                        void handleStatusUpdate(booking.id, "completed")
                      }
                    >
                      {t("bookings.markCompleted")}
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      <p className="prototype-note">
        Booking requests are saved in the shared database and remain pending
        until accepted by a provider.
      </p>

      {payingBooking && (
        <dialog
          aria-labelledby="pay-modal-title"
          className="profile-modal"
          onCancel={(e) => {
            e.preventDefault();
            setPayingBooking(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayingBooking(null);
          }}
          ref={payDialogRef}
        >
          <div className="profile-modal-header">
            <div>
              <p className="eyebrow">Settlement</p>
              <h2 id="pay-modal-title">
                Pay {formatMoney(payingBooking.priceEstimate)}
              </h2>
            </div>
            <button
              aria-label="Close payment modal"
              className="profile-modal-close"
              onClick={() => setPayingBooking(null)}
              type="button"
            >
              ×
            </button>
          </div>
          <div className="data-form">
            <div className="field">
              <label htmlFor="pay-method">Payment method</label>
              <select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as "upi" | "cash")
                }
              >
                <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                <option value="cash">Cash on pickup / delivery</option>
              </select>
            </div>
            {paymentMethod === "upi" && (
              <p className="muted-copy" style={{ margin: 0 }}>
                UPI ID: <strong>fieldfare-pool@upi</strong> · Ref:{" "}
                {payingBooking.id.slice(-8)}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button button--quiet"
                onClick={() => setPayingBooking(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="button"
                type="button"
                onClick={async () => {
                  try {
                    await payBooking(payingBooking.id, paymentMethod);
                    showToast("Payment recorded.", "success");
                    setPayingBooking(null);
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : "Payment failed.",
                      "error",
                    );
                  }
                }}
              >
                {t("bookings.confirmPayment")}
              </button>
            </div>
          </div>
        </dialog>
      )}

      {ratingBooking && (
        <dialog
          aria-labelledby="rate-modal-title"
          className="profile-modal"
          onCancel={(e) => {
            e.preventDefault();
            setRatingBooking(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setRatingBooking(null);
          }}
          ref={rateDialogRef}
        >
          <div className="profile-modal-header">
            <div>
              <p className="eyebrow">Feedback</p>
              <h2 id="rate-modal-title">Rate completed trip</h2>
            </div>
            <button
              aria-label="Close rating modal"
              className="profile-modal-close"
              onClick={() => setRatingBooking(null)}
              type="button"
            >
              ×
            </button>
          </div>
          <div className="data-form">
            <div className="field">
              <label htmlFor="rate-stars">Rating (1–5 stars)</label>
              <select
                id="rate-stars"
                value={ratingStars}
                onChange={(e) => setRatingStars(Number(e.target.value))}
              >
                <option value={5}>★★★★★ (5 - Excellent)</option>
                <option value={4}>★★★★☆ (4 - Good)</option>
                <option value={3}>★★★☆☆ (3 - Okay)</option>
                <option value={2}>★★☆☆☆ (2 - Poor)</option>
                <option value={1}>★☆☆☆☆ (1 - Very poor)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="rate-review">Short review (optional)</label>
              <input
                id="rate-review"
                placeholder="On time and careful with produce"
                value={ratingReview}
                onChange={(e) => setRatingReview(e.target.value)}
              />
            </div>
            <div className="form-actions">
              <button
                className="button button--quiet"
                onClick={() => setRatingBooking(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="button"
                type="button"
                onClick={async () => {
                  try {
                    await rateBooking(
                      ratingBooking.id,
                      ratingStars,
                      ratingReview,
                    );
                    showToast("Thank you for rating!", "success");
                    setRatingBooking(null);
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : "Could not submit rating.",
                      "error",
                    );
                  }
                }}
              >
                {t("bookings.submitRating")}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
