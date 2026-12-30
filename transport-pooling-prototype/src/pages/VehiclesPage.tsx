import { useState, type FormEvent } from "react";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type { CargoCategory } from "../models";
import StatusPill from "../components/StatusPill";

export default function VehiclesPage() {
  const { activeRole, activeDriver, vehicles, users, addVehicle } =
    usePrototypeData();
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const visibleVehicles =
    activeRole === "driver" && activeDriver
      ? vehicles.filter((vehicle) => vehicle.ownerId === activeDriver.id)
      : vehicles;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const cargoCategory = data.get("cargoCategory") as CargoCategory;
    const features = String(data.get("features"))
      .split(",")
      .map((feature) => feature.trim())
      .filter(Boolean);

    try {
      await addVehicle({
        registration: String(data.get("registration")).trim(),
        vehicleType: String(data.get("vehicleType")),
        payloadKg: Number(data.get("payloadKg")),
        cargoCategories: [cargoCategory],
        features,
        status: "active",
      });
      form.reset();
      setShowForm(false);
      setNotice("Vehicle saved. It will remain unverified until reviewed.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not save this vehicle.",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            {activeRole === "driver" ? "My fleet" : "Available transport"}
          </p>
          <h1>
            {activeRole === "driver" ? "My vehicles" : "Available vehicles"}
          </h1>
          <p className="intro-copy">
            {activeRole === "driver"
              ? "Manage your registered vehicles, payload limits, and cargo suitability."
              : "Review registered vehicles, payload limits, and cargo suitability."}
          </p>
        </div>
        {activeRole === "driver" && (
          <button
            className="button"
            type="button"
            onClick={() => setShowForm((value) => !value)}
          >
            {showForm ? "Close form" : "Add a vehicle"}
          </button>
        )}
      </div>

      {notice && (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      )}

      {showForm && (
        <section className="panel form-panel" aria-labelledby="vehicle-form-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Fleet record</p>
              <h2 id="vehicle-form-title">Add a vehicle</h2>
            </div>
          </div>
          <form className="data-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="vehicle-registration">Registration</label>
              <input
                id="vehicle-registration"
                name="registration"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="vehicle-type">Vehicle type</label>
              <select id="vehicle-type" name="vehicleType">
                <option>Covered mini truck</option>
                <option>Open goods vehicle</option>
                <option>Refrigerated van</option>
                <option>Small cargo auto</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vehicle-payload">Payload limit (kg)</label>
              <input
                id="vehicle-payload"
                name="payloadKg"
                type="number"
                min="1"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="vehicle-cargo">Suitable cargo</label>
              <select id="vehicle-cargo" name="cargoCategory">
                <option value="vegetables">Vegetables</option>
                <option value="grains">Grains</option>
                <option value="fruit">Fruit</option>
                <option value="mixed">Mixed produce</option>
              </select>
            </div>
            <div className="field form-field-wide">
              <label htmlFor="vehicle-features">Handling features</label>
              <input
                id="vehicle-features"
                name="features"
                placeholder="Covered cargo, easy loading"
              />
            </div>
            <p className="form-owner">
              Added vehicles start unverified until reviewed by an operator.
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
                Add vehicle
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="vehicle-grid">
        {visibleVehicles.map((vehicle) => {
          const owner = users.find((user) => user.id === vehicle.ownerId);

          return (
            <article className="vehicle-card" key={vehicle.id}>
              <div className="vehicle-card-heading">
                <span className="vehicle-icon" aria-hidden="true">
                  ▰
                </span>
                <StatusPill status={vehicle.verified ? "verified" : "unverified"} />
              </div>
              <p className="eyebrow">{vehicle.registration}</p>
              <h2>{vehicle.vehicleType}</h2>
              <p className="vehicle-owner">{owner?.name ?? "Fleet vehicle"}</p>
              <div className="vehicle-specs">
                <div>
                  <span>Payload limit</span>
                  <strong>{vehicle.payloadKg.toLocaleString("en-IN")} kg</strong>
                </div>
                <div>
                  <span>Current status</span>
                  <strong className="capitalize">{vehicle.status}</strong>
                </div>
              </div>
              <div className="ride-details">
                {vehicle.cargoCategories.map((category) => (
                  <span className="detail-chip" key={category}>
                    {category}
                  </span>
                ))}
                {vehicle.features.map((feature) => (
                  <span className="detail-chip" key={feature}>
                    {feature}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
      <p className="prototype-note">
        Vehicle records are stored in Fieldfare. Verification badges require
        review and do not represent third-party checks.
      </p>
    </div>
  );
}
