import { useMemo, useState } from "react";
import JourneyCard from "../components/JourneyCard";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type { CargoCategory, Journey } from "../models";

export default function FindTransportPage() {
  const { journeys, createBooking } = usePrototypeData();
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [cargo, setCargo] = useState<CargoCategory | "">("");
  const [requestedJourneyIds, setRequestedJourneyIds] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  const filteredJourneys = useMemo(
    () =>
      journeys.filter((journey) => {
        if (journey.status !== "open") return false;
        const from = pickup.trim().toLowerCase();
        const to = destination.trim().toLowerCase();
        const fromIndex = from
          ? journey.route.findIndex((place) =>
              place.toLowerCase().includes(from),
            )
          : -1;
        const toIndex = to
          ? journey.route.findIndex(
              (place, index) =>
                index > fromIndex && place.toLowerCase().includes(to),
            )
          : -1;
        const routeMatches =
          (!from || fromIndex >= 0) && (!to || toIndex >= 0);
        const cargoMatches =
          !cargo || journey.cargoCategories.includes(cargo);

        return routeMatches && cargoMatches;
      }),
    [cargo, destination, journeys, pickup],
  );

  async function handleRequest(journey: Journey) {
    try {
      await createBooking(journey);
      setRequestedJourneyIds((current) => [...current, journey.id]);
      setNotice("Booking request saved. It is pending provider acceptance.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not request this journey.",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Share a route</p>
          <h1>Find transport</h1>
          <p className="intro-copy">
            Search vehicles with spare capacity on routes near your pickup and
            destination.
          </p>
        </div>
      </div>

      <form className="search-panel" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <label htmlFor="find-pickup">Pickup area</label>
          <input
            id="find-pickup"
            value={pickup}
            onChange={(event) => setPickup(event.target.value)}
            placeholder="e.g. Thanjavur"
          />
        </div>
        <div className="field">
          <label htmlFor="find-destination">Destination</label>
          <input
            id="find-destination"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            placeholder="e.g. Chennai"
          />
        </div>
        <div className="field">
          <label htmlFor="find-cargo">Cargo type</label>
          <select
            id="find-cargo"
            value={cargo}
            onChange={(event) =>
              setCargo(event.target.value as CargoCategory | "")
            }
          >
            <option value="">Any produce</option>
            <option value="vegetables">Vegetables</option>
            <option value="grains">Grains</option>
            <option value="fruit">Fruit</option>
            <option value="mixed">Mixed produce</option>
          </select>
        </div>
        <button className="button search-button" type="submit">
          Search routes
        </button>
      </form>

      <div className="section-title-row">
        <h2>Available journeys</h2>
        <span className="results-count">
          {filteredJourneys.length} matching
        </span>
      </div>
      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}
      <div className="journey-list">
        {filteredJourneys.map((journey) => (
          <JourneyCard
            key={journey.id}
            journey={journey}
            onRequest={handleRequest}
            requested={requestedJourneyIds.includes(journey.id)}
          />
        ))}
        {filteredJourneys.length === 0 && (
          <div className="empty-state">
            <strong>No matching journeys</strong>
            Try a nearby town or another cargo type. You can also post a load
            for providers to review.
          </div>
        )}
      </div>
      <p className="prototype-note">
        Routes and booking requests are shared through the Fieldfare database.
      </p>
    </div>
  );
}
