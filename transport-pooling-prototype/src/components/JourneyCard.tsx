import { usePrototypeData } from "../data/PrototypeDataContext";
import type { Journey } from "../models";
import { formatDate, formatMoney, formatTime } from "../utils/format";
import StatusPill from "./StatusPill";

interface JourneyCardProps {
  journey: Journey;
  onRequest?: (journey: Journey) => void;
  requested?: boolean;
  requestedWeightKg?: number;
}

export default function JourneyCard({
  journey,
  onRequest,
  requested = false,
  requestedWeightKg,
}: JourneyCardProps) {
  const { users, vehicles } = usePrototypeData();
  const driver = users.find((user) => user.id === journey.driverId);
  const vehicle = vehicles.find((item) => item.id === journey.vehicleId);

  const remainingKg = Math.max(
    0,
    Math.min(journey.capacityKg, journey.remainingCapacityKg),
  );
  const bookedKg = Math.max(0, journey.capacityKg - remainingKg);
  const bookedPct =
    journey.capacityKg > 0
      ? Math.min(100, Math.round((bookedKg / journey.capacityKg) * 100))
      : 0;
  const isFull = journey.status !== "open" || remainingKg <= 0;
  const exceedsCapacity =
    requestedWeightKg !== undefined &&
    Number.isFinite(requestedWeightKg) &&
    requestedWeightKg > 0 &&
    requestedWeightKg > remainingKg;

  const buttonLabel = requested
    ? "Request drafted"
    : isFull
      ? "Transport Fully Booked"
      : exceedsCapacity
        ? "Insufficient Capacity"
        : "Book Now";

  return (
    <article className="journey-card">
      <div className="journey-card-main">
        <div className="journey-heading">
          <div className="journey-route">
            <span className="journey-endpoint">{journey.route[0]}</span>
            <span className="journey-arrow" aria-hidden="true">
              →
            </span>
            <span className="journey-endpoint">
              {journey.route[journey.route.length - 1]}
            </span>
          </div>
          <StatusPill status={journey.status} />
        </div>
        <div className="journey-meta">
          <span>{formatDate(journey.departureAt)}</span>
          <span>{formatTime(journey.departureAt)}</span>
          <span>{journey.route.length} route stops</span>
          {journey.recurringDays && journey.recurringDays.length > 0 && (
            <span>Repeats: {journey.recurringDays.join(", ")}</span>
          )}
          {journey.rating > 0 && <span>★ {journey.rating.toFixed(1)}</span>}
        </div>
        <div className="journey-meta">
          <span>{vehicle?.vehicleType ?? "Vehicle details pending"}</span>
          <span>{driver?.name ?? "Provider"}</span>
          <span>{journey.cargoCategories.join(", ")}</span>
        </div>
        <div className="journey-capacity-block">
          <div className="journey-capacity-labels">
            <span>
              Booked load: {bookedKg.toLocaleString("en-IN")} /{" "}
              {journey.capacityKg.toLocaleString("en-IN")} kg
            </span>
            <strong>
              Remaining: {remainingKg.toLocaleString("en-IN")} kg
            </strong>
          </div>
          <div
            className="journey-capacity-track"
            role="progressbar"
            aria-label="Vehicle booked load"
            aria-valuemin={0}
            aria-valuemax={journey.capacityKg}
            aria-valuenow={bookedKg}
          >
            <span
              className={`journey-capacity-fill${isFull ? " is-full" : ""}`}
              style={{ width: `${bookedPct}%` }}
            />
          </div>
        </div>
        {(driver?.photoUrl || vehicle?.photoUrl) && (
          <div className="card-media-row">
            {driver?.photoUrl && (
              <img
                className="card-avatar-thumb"
                src={driver.photoUrl}
                alt={driver.name}
              />
            )}
            {vehicle?.photoUrl && (
              <img
                className="card-vehicle-thumb"
                src={vehicle.photoUrl}
                alt={vehicle.vehicleType}
              />
            )}
          </div>
        )}
      </div>
      <div className="journey-card-action">
        <strong>{formatMoney(journey.priceEstimate)}</strong>
        <span className="price-caption">estimated contribution</span>
        {onRequest && (
          <button
            className="button button--quiet"
            type="button"
            disabled={requested || isFull || exceedsCapacity}
            onClick={() => onRequest(journey)}
          >
            {buttonLabel}
          </button>
        )}
      </div>
    </article>
  );
}
