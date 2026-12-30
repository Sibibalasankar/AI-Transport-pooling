import { useState } from "react";
import { Link } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import { usePrototypeData } from "../data/PrototypeDataContext";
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
    updateBookingStatus,
  } = usePrototypeData();
  const [notice, setNotice] = useState("");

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
      setNotice(`Booking updated to ${status.replace("_", " ")}.`);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not update booking.",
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
              ? "Pickup requests & trips"
              : "Bookings & trips"}
          </h1>
          <p className="intro-copy">
            {activeRole === "driver"
              ? "Review farmer space requests for your routes and update trip progress."
              : "Review space requests and follow the status of your transport."}
          </p>
        </div>
      </div>
      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}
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
                  <strong>{driver?.name ?? "Provider"}</strong>
                </div>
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
              {activeRole === "farmer" && booking.status === "in_transit" && (
                <Link
                  className="button button--quiet booking-track-link"
                  to={`/tracking/${booking.id}`}
                >
                  Track trip
                </Link>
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
                        Accept request
                      </button>
                      <button
                        className="button button--quiet"
                        type="button"
                        onClick={() =>
                          void handleStatusUpdate(booking.id, "cancelled")
                        }
                      >
                        Decline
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
                      Start transit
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
                      Mark completed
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
