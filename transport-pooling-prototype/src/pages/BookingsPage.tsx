import { Link } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { formatDateTime, formatMoney } from "../utils/format";

export default function BookingsPage() {
  const { bookings, journeys, loadRequests, users } = usePrototypeData();

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Trip coordination</p>
          <h1>Bookings &amp; trips</h1>
          <p className="intro-copy">
            Review space requests and follow the status of your transport.
          </p>
        </div>
      </div>
      <div className="section-title-row">
        <h2>Your bookings</h2>
        <span className="results-count">{bookings.length} total</span>
      </div>
      <div className="booking-list">
        {bookings.map((booking) => {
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
              {booking.status === "in_transit" && (
                <Link
                  className="button button--quiet booking-track-link"
                  to={`/tracking/${booking.id}`}
                >
                  Track trip
                </Link>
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
