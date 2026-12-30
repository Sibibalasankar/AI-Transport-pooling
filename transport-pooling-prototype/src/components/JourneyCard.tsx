import { usePrototypeData } from "../data/PrototypeDataContext";
import type { Journey } from "../models";
import { formatDate, formatMoney, formatTime } from "../utils/format";
import StatusPill from "./StatusPill";

interface JourneyCardProps {
  journey: Journey;
  onRequest?: (journey: Journey) => void;
  requested?: boolean;
}

export default function JourneyCard({
  journey,
  onRequest,
  requested = false,
}: JourneyCardProps) {
  const { users, vehicles } = usePrototypeData();
  const driver = users.find((user) => user.id === journey.driverId);
  const vehicle = vehicles.find((item) => item.id === journey.vehicleId);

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
          <span>
            {journey.remainingCapacityKg.toLocaleString("en-IN")} kg available
          </span>
          <span>{driver?.name ?? "Provider"}</span>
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
            disabled={requested || journey.status !== "open"}
            onClick={() => onRequest(journey)}
          >
            {requested ? "Request drafted" : "Request space"}
          </button>
        )}
      </div>
    </article>
  );
}
