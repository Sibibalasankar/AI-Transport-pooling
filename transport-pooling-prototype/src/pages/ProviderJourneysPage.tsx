import { useState, type FormEvent } from "react";
import JourneyCard from "../components/JourneyCard";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type { CargoCategory } from "../models";
import { getFutureDateInputValue } from "../utils/format";

export default function ProviderJourneysPage() {
  const { activeRole, activeDriver, journeys, vehicles, publishJourney } =
    usePrototypeData();
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const visibleJourneys =
    activeRole === "driver" && activeDriver
      ? journeys.filter((journey) => journey.driverId === activeDriver.id)
      : journeys;
  const selectableVehicles =
    activeRole === "driver" && activeDriver
      ? vehicles.filter((vehicle) => vehicle.ownerId === activeDriver.id)
      : vehicles;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const capacityKg = Number(data.get("capacityKg"));
    const cargoCategory = data.get("cargoCategory") as CargoCategory;
    const departureAt = new Date(
      `${data.get("departureDate")}T${data.get("departureTime")}`,
    );
    const arrivalAt = new Date(departureAt.getTime() + 4 * 60 * 60 * 1000);

    try {
      await publishJourney({
        vehicleId: String(data.get("vehicleId")),
        route: [
          String(data.get("origin")).trim(),
          String(data.get("destination")).trim(),
        ],
        departureAt: departureAt.toISOString(),
        arrivalAt: arrivalAt.toISOString(),
        capacityKg,
        cargoCategories: [cargoCategory],
        priceEstimate: Number(data.get("priceEstimate")),
      });
      form.reset();
      setShowForm(false);
      setNotice("Journey saved and shared with Fieldfare users.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not save this journey.",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Transport provider workspace</p>
          <h1>Provider journeys</h1>
          <p className="intro-copy">
            Publish planned routes and show the spare capacity available for
            pooling.
          </p>
        </div>
        <button
          className="button"
          type="button"
          onClick={() => setShowForm((value) => !value)}
        >
          {showForm ? "Close form" : "Publish a journey"}
        </button>
      </div>

      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}

      {showForm && (
        <section className="panel form-panel" aria-labelledby="journey-form-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">New route</p>
              <h2 id="journey-form-title">Share planned vehicle capacity</h2>
            </div>
          </div>
          <form className="data-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="journey-origin">Starting point</label>
              <input id="journey-origin" name="origin" required />
            </div>
            <div className="field">
              <label htmlFor="journey-destination">Destination</label>
              <input id="journey-destination" name="destination" required />
            </div>
            <div className="field">
              <label htmlFor="journey-vehicle">Vehicle</label>
              <select id="journey-vehicle" name="vehicleId" required>
                {selectableVehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.registration} · {vehicle.vehicleType}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="journey-cargo">Suitable cargo</label>
              <select id="journey-cargo" name="cargoCategory" required>
                <option value="vegetables">Vegetables</option>
                <option value="grains">Grains</option>
                <option value="fruit">Fruit</option>
                <option value="mixed">Mixed produce</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="journey-capacity">Available capacity (kg)</label>
              <input
                id="journey-capacity"
                name="capacityKg"
                type="number"
                min="1"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="journey-price">Estimated contribution (₹)</label>
              <input
                id="journey-price"
                name="priceEstimate"
                type="number"
                min="0"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="journey-date">Departure date</label>
              <input
                id="journey-date"
                name="departureDate"
                type="date"
                min={getFutureDateInputValue(0)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="journey-time">Departure time</label>
              <input
                id="journey-time"
                name="departureTime"
                type="time"
                required
              />
            </div>
            <p className="form-owner">
              Arrival time is estimated as four hours after departure.
            </p>
            <div className="form-actions">
              <button
                className="button button--quiet"
                type="button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button className="button" type="submit">
                Publish journey
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="section-title-row">
        <h2>My vehicle routes &amp; space</h2>
        <span className="results-count">{visibleJourneys.length} total</span>
      </div>
      <div className="journey-list">
        {visibleJourneys.map((journey) => (
          <JourneyCard key={journey.id} journey={journey} />
        ))}
      </div>
      <div className="provider-note">
        <strong>Capacity is a planning estimate</strong>
        <span>
          Review every pickup request and confirm route feasibility before
          accepting a booking.
        </span>
      </div>
    </div>
  );
}
