import { Link } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import { MessageIcon, PhoneIcon, TrashIcon } from "../components/ActionIcons";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { BookingStatus } from "../models";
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
    deleteBooking,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();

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
                </div>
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
    </div>
  );
}
