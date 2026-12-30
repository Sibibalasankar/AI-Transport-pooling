import { Link } from "react-router-dom";
import StatusPill from "../components/StatusPill";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type {
  BookingStatus,
  BookingStatusStat,
  CargoVolumeStat,
} from "../models";
import {
  cargoLabel,
  formatDateTime,
  formatMoney,
  statusLabel,
} from "../utils/format";

const bookingStatusColors: Record<BookingStatus, string> = {
  requested: "#d8a53b",
  accepted: "#3d8258",
  in_transit: "#4b82b2",
  completed: "#87958a",
  cancelled: "#ba6c5a",
};

function CargoVolumeChart({ data }: { data: CargoVolumeStat[] }) {
  const maxWeight = Math.max(1, ...data.map((item) => item.weightKg));
  const totalWeight = data.reduce((sum, item) => sum + item.weightKg, 0);

  return (
    <section className="panel overview-chart" aria-labelledby="cargo-chart-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Load requests</p>
          <h2 id="cargo-chart-title">Cargo volume by type</h2>
        </div>
        <span className="chart-total">
          {totalWeight.toLocaleString("en-IN")} kg total
        </span>
      </div>
      <div className="bar-chart">
        {data.map((item) => (
          <div className="bar-chart-row" key={item.category}>
            <span className="chart-label">{cargoLabel(item.category)}</span>
            <div
              className="bar-track"
              role="meter"
              aria-label={`${cargoLabel(item.category)} weight`}
              aria-valuemin={0}
              aria-valuemax={maxWeight}
              aria-valuenow={item.weightKg}
            >
              <span
                className={`bar-fill bar-fill--${item.category}`}
                style={{
                  width: `${item.weightKg ? Math.max(4, (item.weightKg / maxWeight) * 100) : 0}%`,
                }}
              />
            </div>
            <strong className="bar-value">
              {item.weightKg.toLocaleString("en-IN")} kg
            </strong>
          </div>
        ))}
      </div>
      <p className="chart-footnote">Weights from your current load list</p>
    </section>
  );
}

function BookingStatusChart({
  counts,
  total,
}: {
  counts: BookingStatusStat[];
  total: number;
}) {
  const radius = 43;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <section className="panel overview-chart" aria-labelledby="booking-chart-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Trip activity</p>
          <h2 id="booking-chart-title">Booking status</h2>
        </div>
        <span className="chart-total">
          {total} {total === 1 ? "booking" : "bookings"}
        </span>
      </div>
      <div className="booking-chart-content">
        <div className="booking-donut">
          <svg
            viewBox="0 0 120 120"
            role="img"
            aria-label={`Booking status breakdown across ${total} bookings`}
          >
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#edf0e9"
              strokeWidth="13"
            />
            {total > 0 &&
              counts.map(({ status, count }) => {
                if (!count) return null;
                const segment = (count / total) * circumference;
                const currentOffset = offset;
                offset += segment;

                return (
                  <circle
                    key={status}
                    className="donut-segment"
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={bookingStatusColors[status]}
                    strokeDasharray={`${segment} ${circumference - segment}`}
                    strokeDashoffset={-currentOffset}
                    strokeWidth="13"
                    transform="rotate(-90 60 60)"
                  />
                );
              })}
          </svg>
          <span className="booking-donut-center">
            <strong>{total}</strong>
            <span>trips</span>
          </span>
        </div>
        <div className="donut-legend">
          {counts.map(({ status, count }) => (
            <div className="donut-legend-row" key={status}>
              <span
                className="donut-legend-dot"
                style={{ backgroundColor: bookingStatusColors[status] }}
                aria-hidden="true"
              />
              <span>{statusLabel(status)}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
      </div>
      <p className="chart-footnote">Requests remain pending until accepted</p>
    </section>
  );
}

export default function DashboardPage() {
  const {
    currentFarmer,
    activeDriver,
    activeRole,
    loadRequests,
    bookings,
    journeys,
    vehicles,
    dashboard,
  } = usePrototypeData();
  const openLoads =
    dashboard?.openLoadsCount ??
    loadRequests.filter((load) => load.status === "open").length;
  const activeTrips =
    dashboard?.activeTripsCount ??
    bookings.filter(
      (booking) =>
        booking.status === "accepted" || booking.status === "in_transit",
    ).length;
  const availableCapacity =
    dashboard?.availableCapacityKg ??
    journeys
      .filter((journey) => journey.status === "open")
      .reduce((total, journey) => total + journey.remainingCapacityKg, 0);
  const cargoVolumes =
    dashboard?.cargoVolumes ??
    (["vegetables", "grains", "fruit", "mixed"] as const).map((category) => ({
      category,
      weightKg: loadRequests
        .filter((load) => load.cargoCategory === category)
        .reduce((sum, load) => sum + load.weightKg, 0),
    }));
  const bookingStatusCounts =
    dashboard?.bookingStatusCounts ??
    (Object.keys(bookingStatusColors) as BookingStatus[]).map((status) => ({
      status,
      count: bookings.filter((booking) => booking.status === status).length,
    }));
  const totalBookingsCount = dashboard?.totalBookingsCount ?? bookings.length;
  const nextBooking = bookings.find(
    (booking) => booking.status === "accepted" || booking.status === "requested",
  );
  const nextJourney = journeys.find(
    (journey) => journey.id === nextBooking?.journeyId,
  );

  if (activeRole === "driver") {
    const driverJourneys = activeDriver
      ? journeys.filter((journey) => journey.driverId === activeDriver.id)
      : journeys;
    const driverOpenJourneys = driverJourneys.filter(
      (journey) => journey.status === "open" || journey.status === "in_transit",
    );
    const driverSpaceAvailable = driverJourneys
      .filter((journey) => journey.status === "open")
      .reduce((total, journey) => total + journey.remainingCapacityKg, 0);
    const driverVehicles = activeDriver
      ? vehicles.filter((vehicle) => vehicle.ownerId === activeDriver.id)
      : vehicles;
    const openProducts = loadRequests.filter((load) => load.status === "open");
    const nextDriverJourney = driverOpenJourneys[0];

    return (
      <div className="page">
        <div className="page-header dashboard-greeting">
          <div>
            <p className="eyebrow">Driver workspace</p>
            <h1>
              Good morning, {(activeDriver?.name ?? "Driver").split(" ")[0]}.
            </h1>
            <p className="intro-copy">
              Products ready for pickup and your active routes around{" "}
              {activeDriver?.homeRegion ?? currentFarmer.homeRegion}.
            </p>
          </div>
          <Link className="button" to="/provider/journeys">
            Publish a route
          </Link>
        </div>

        <section className="metric-grid" aria-label="Driver overview">
          <article className="metric-card">
            <span className="metric-label">Products to pick</span>
            <strong>{openLoads}</strong>
            <span className="metric-footnote">Open farmer load requests</span>
          </article>
          <article className="metric-card">
            <span className="metric-label">My active routes</span>
            <strong>{driverOpenJourneys.length}</strong>
            <span className="metric-footnote">Open or in-transit journeys</span>
          </article>
          <article className="metric-card">
            <span className="metric-label">Space available</span>
            <strong>{driverSpaceAvailable.toLocaleString("en-IN")} kg</strong>
            <span className="metric-footnote">Remaining on your routes</span>
          </article>
          <article className="metric-card metric-card--highlight">
            <span className="metric-label">My vehicles</span>
            <strong>{driverVehicles.length}</strong>
            <span className="metric-footnote">
              {activeDriver?.homeRegion ?? "Registered fleet"}
            </span>
          </article>
        </section>

        <div className="overview-chart-grid">
          <CargoVolumeChart data={cargoVolumes} />
          <BookingStatusChart
            counts={bookingStatusCounts}
            total={totalBookingsCount}
          />
        </div>

        <div className="dashboard-grid">
          <section className="panel" aria-labelledby="driver-next-route-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">My schedule</p>
                <h2 id="driver-next-route-title">Next route</h2>
              </div>
              <Link to="/provider/journeys">All routes</Link>
            </div>
            {nextDriverJourney ? (
              <div className="next-trip-card">
                <div className="journey-route">
                  <span className="journey-endpoint">
                    {nextDriverJourney.route[0]}
                  </span>
                  <span className="journey-arrow" aria-hidden="true">
                    →
                  </span>
                  <span className="journey-endpoint">
                    {nextDriverJourney.route[nextDriverJourney.route.length - 1]}
                  </span>
                </div>
                <p className="next-trip-time">
                  {formatDateTime(nextDriverJourney.departureAt)}
                </p>
                <div className="panel-inline">
                  <StatusPill status={nextDriverJourney.status} />
                  <span>
                    {nextDriverJourney.remainingCapacityKg.toLocaleString("en-IN")}{" "}
                    kg space left
                  </span>
                </div>
              </div>
            ) : (
              <p className="muted-copy">No active routes scheduled.</p>
            )}
          </section>

          <section className="panel" aria-labelledby="driver-products-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Available cargo</p>
                <h2 id="driver-products-title">Products to pick</h2>
              </div>
              <Link to="/loads">View all</Link>
            </div>
            <div className="compact-list">
              {openProducts.slice(0, 3).map((load) => (
                <div className="compact-row" key={load.id}>
                  <div>
                    <strong>{load.cargoLabel}</strong>
                    <span>
                      {load.pickup} → {load.destination} · {load.weightKg} kg ·{" "}
                      {formatMoney(load.budget)}
                    </span>
                  </div>
                  <StatusPill status={load.status} />
                </div>
              ))}
              {openProducts.length === 0 && (
                <p className="muted-copy">No open products waiting right now.</p>
              )}
            </div>
          </section>
        </div>
        <p className="prototype-note">
          Driver overview values are loaded directly from MongoDB.
        </p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header dashboard-greeting">
        <div>
          <p className="eyebrow">Farmer workspace</p>
          <h1>Good morning, {currentFarmer.name.split(" ")[0]}.</h1>
          <p className="intro-copy">
            Here&apos;s what&apos;s moving around {currentFarmer.homeRegion}.
          </p>
        </div>
        <Link className="button" to="/find-transport">
          Find transport
        </Link>
      </div>

      <section className="metric-grid" aria-label="Transport overview">
        <article className="metric-card">
          <span className="metric-label">Open load requests</span>
          <strong>{openLoads}</strong>
          <span className="metric-footnote">Waiting for a transport match</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Active trips</span>
          <strong>{activeTrips}</strong>
          <span className="metric-footnote">Accepted or in transit</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Space on nearby routes</span>
          <strong>{availableCapacity.toLocaleString("en-IN")} kg</strong>
          <span className="metric-footnote">Across open journeys</span>
        </article>
        <article className="metric-card metric-card--highlight">
          <span className="metric-label">Your farm</span>
          <strong>{currentFarmer.farmName}</strong>
          <span className="metric-footnote">{currentFarmer.homeRegion}</span>
        </article>
      </section>

      <div className="overview-chart-grid">
        <CargoVolumeChart data={cargoVolumes} />
        <BookingStatusChart
          counts={bookingStatusCounts}
          total={totalBookingsCount}
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel" aria-labelledby="next-trip-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Coming up</p>
              <h2 id="next-trip-title">Next trip</h2>
            </div>
            <Link to="/bookings">All trips</Link>
          </div>
          {nextBooking && nextJourney ? (
            <div className="next-trip-card">
              <div className="journey-route">
                <span className="journey-endpoint">{nextJourney.route[0]}</span>
                <span className="journey-arrow" aria-hidden="true">
                  →
                </span>
                <span className="journey-endpoint">
                  {nextJourney.route[nextJourney.route.length - 1]}
                </span>
              </div>
              <p className="next-trip-time">
                {formatDateTime(nextJourney.departureAt)}
              </p>
              <div className="panel-inline">
                <StatusPill status={nextBooking.status} />
                <span>{formatMoney(nextBooking.priceEstimate)} estimate</span>
              </div>
            </div>
          ) : (
            <p className="muted-copy">No upcoming trips in this prototype.</p>
          )}
        </section>

        <section className="panel" aria-labelledby="recent-loads-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Recent activity</p>
              <h2 id="recent-loads-title">Your load requests</h2>
            </div>
            <Link to="/loads">View all</Link>
          </div>
          <div className="compact-list">
            {loadRequests.slice(0, 3).map((load) => (
              <div className="compact-row" key={load.id}>
                <div>
                  <strong>{load.cargoLabel}</strong>
                  <span>
                    {load.pickup} → {load.destination} · {load.weightKg} kg
                  </span>
                </div>
                <StatusPill status={load.status} />
              </div>
            ))}
          </div>
        </section>
      </div>
      <p className="prototype-note">
        Overview values are calculated from the saved Fieldfare records.
      </p>
    </div>
  );
}
