import { useState, type FormEvent } from "react";
import StatusPill from "../components/StatusPill";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type { CargoCategory } from "../models";
import { formatDate, formatMoney, getFutureDateInputValue } from "../utils/format";

export default function LoadsPage() {
  const { currentFarmer, loadRequests, createLoad } = usePrototypeData();
  const [showForm, setShowForm] = useState(false);
  const [createdNotice, setCreatedNotice] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const cargoCategory = data.get("cargoCategory") as CargoCategory;
    const weightKg = Number(data.get("weightKg"));
    const budget = Number(data.get("budget"));

    try {
      await createLoad({
        pickup: String(data.get("pickup")).trim(),
        destination: String(data.get("destination")).trim(),
        cargoCategory,
        cargoLabel: String(data.get("cargoLabel")).trim(),
        weightKg,
        requestedDate: new Date(`${data.get("requestedDate")}T12:00:00`).toISOString(),
        budget,
      });
      form.reset();
      setShowForm(false);
      setCreatedNotice("Load request saved.");
    } catch (error) {
      setCreatedNotice(
        error instanceof Error ? error.message : "Could not save this load.",
      );
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Farmer requests</p>
          <h1>My loads</h1>
          <p className="intro-copy">
            Track produce you need to move and review its matching status.
          </p>
        </div>
        <button
          className="button"
          type="button"
          onClick={() => setShowForm((value) => !value)}
        >
          {showForm ? "Close form" : "Post a load"}
        </button>
      </div>

      {createdNotice && (
        <p className="inline-notice" role="status">
          {createdNotice}
        </p>
      )}

      {showForm && (
        <section className="panel form-panel" aria-labelledby="load-form-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">New request</p>
              <h2 id="load-form-title">What do you need to move?</h2>
            </div>
          </div>
          <form className="data-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="load-pickup">Pickup area</label>
              <input id="load-pickup" name="pickup" required />
            </div>
            <div className="field">
              <label htmlFor="load-destination">Destination</label>
              <input id="load-destination" name="destination" required />
            </div>
            <div className="field">
              <label htmlFor="load-cargo-label">Produce</label>
              <input id="load-cargo-label" name="cargoLabel" required />
            </div>
            <div className="field">
              <label htmlFor="load-category">Cargo category</label>
              <select id="load-category" name="cargoCategory" required>
                <option value="vegetables">Vegetables</option>
                <option value="grains">Grains</option>
                <option value="fruit">Fruit</option>
                <option value="mixed">Mixed produce</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="load-weight">Approx. weight (kg)</label>
              <input
                id="load-weight"
                name="weightKg"
                type="number"
                min="1"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="load-budget">Budget estimate (₹)</label>
              <input
                id="load-budget"
                name="budget"
                type="number"
                min="0"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="load-date">Preferred date</label>
              <input
                id="load-date"
                name="requestedDate"
                type="date"
                min={getFutureDateInputValue(0)}
                required
              />
            </div>
            <p className="form-owner">
              Request for {currentFarmer.farmName} · {currentFarmer.homeRegion}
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
                Add load
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="section-title-row">
        <h2>Load requests</h2>
        <span className="results-count">{loadRequests.length} total</span>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Produce</th>
              <th scope="col">Route</th>
              <th scope="col">Weight</th>
              <th scope="col">Preferred date</th>
              <th scope="col">Budget</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {loadRequests.map((load) => (
              <tr key={load.id}>
                <td>
                  <strong>{load.cargoLabel}</strong>
                  <span className="table-subtext">{load.cargoCategory}</span>
                </td>
                <td>
                  {load.pickup} <span aria-hidden="true">→</span>{" "}
                  {load.destination}
                </td>
                <td>{load.weightKg.toLocaleString("en-IN")} kg</td>
                <td>{formatDate(load.requestedDate)}</td>
                <td>{formatMoney(load.budget)}</td>
                <td>
                  <StatusPill status={load.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="prototype-note">
        Load requests are saved to the shared Fieldfare database.
      </p>
    </div>
  );
}
