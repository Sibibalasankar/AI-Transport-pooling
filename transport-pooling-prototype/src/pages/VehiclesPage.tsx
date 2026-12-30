import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { usePrototypeData } from "../data/PrototypeDataContext";
import type { CargoCategory, Vehicle } from "../models";
import StatusPill from "../components/StatusPill";
import { EditIcon, TrashIcon } from "../components/ActionIcons";
import { useToast } from "../components/ToastContext";
import { useLanguage } from "../i18n/LanguageContext";
import { readImageAsDataUrl } from "../utils/image";

export default function VehiclesPage() {
  const {
    activeRole,
    activeDriver,
    vehicles,
    journeys,
    users,
    addVehicle,
    updateVehicle,
    deleteVehicle,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [photoDraft, setPhotoDraft] = useState<string>("");
  const [inspectingPhoto, setInspectingPhoto] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const isModalOpen = showForm || Boolean(editingVehicle);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isModalOpen && !dialog.open) {
      setPhotoDraft(editingVehicle?.photoUrl ?? "");
      dialog.showModal();
    }
    if (!isModalOpen && dialog.open) dialog.close();
  }, [editingVehicle?.photoUrl, isModalOpen]);

  function closeModal() {
    setShowForm(false);
    setEditingVehicle(null);
    setPhotoDraft("");
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (showForm && !dialog.open) dialog.showModal();
    if (!showForm && dialog.open) dialog.close();
  }, [showForm]);
  const visibleVehicles =
    activeRole === "driver" && activeDriver
      ? vehicles.filter((vehicle) => vehicle.ownerId === activeDriver.id)
      : vehicles;

  async function handleNewVehiclePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setPhotoDraft(await readImageAsDataUrl(file));
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not load image.",
        "error",
      );
    }
  }

  async function handleInspectVehiclePhoto() {
    if (!photoDraft || inspectingPhoto) return;
    setInspectingPhoto(true);
    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
      const res = await fetch(`${apiBase}/ai/inspect-photo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: photoDraft, kind: "vehicle" }),
      });
      const body = (await res.json()) as {
        vehicleType?: string;
        cargoCategory?: CargoCategory;
        features?: string[];
        summary?: string;
      };
      const form = formRef.current;
      if (form) {
        const typeEl = form.elements.namedItem("vehicleType") as HTMLSelectElement | null;
        const cargoEl = form.elements.namedItem("cargoCategory") as HTMLSelectElement | null;
        const featEl = form.elements.namedItem("features") as HTMLInputElement | null;
        if (typeEl && body.vehicleType) typeEl.value = body.vehicleType;
        if (cargoEl && body.cargoCategory) cargoEl.value = body.cargoCategory;
        if (featEl && body.features?.length) featEl.value = body.features.join(", ");
      }
      showToast(body.summary ?? "AI detected vehicle details.", "success");
    } catch {
      showToast("Could not analyze vehicle photo.", "error");
    } finally {
      setInspectingPhoto(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const cargoCategory = data.get("cargoCategory") as CargoCategory;
    const features = String(data.get("features"))
      .split(",")
      .map((feature) => feature.trim())
      .filter(Boolean);
    const status = String(data.get("status") ?? "active") as Vehicle["status"];
    const rcNumber = String(data.get("rcNumber") ?? "").trim().toUpperCase();

    const payload = {
      registration: String(data.get("registration")).trim(),
      vehicleType: String(data.get("vehicleType")),
      payloadKg: Number(data.get("payloadKg")),
      cargoCategories: [cargoCategory],
      features,
      status,
      ...(rcNumber ? { rcNumber } : {}),
      ...(photoDraft ? { photoUrl: photoDraft } : {}),
    };

    try {
      if (editingVehicle) {
        await updateVehicle(editingVehicle.id, {
          ...payload,
          photoUrl: photoDraft,
        });
        showToast("Vehicle updated.", "success");
      } else {
        await addVehicle(payload);
        showToast("Vehicle saved. It will remain unverified until reviewed.", "success");
      }
      form.reset();
      closeModal();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not save this vehicle.",
        "error",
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
            {activeRole === "driver"
              ? t("vehicles.driverTitle")
              : t("vehicles.farmerTitle")}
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
            {showForm ? t("action.closeForm") : t("vehicles.add")}
          </button>
        )}
      </div>

      {activeRole === "driver" && isModalOpen && (
        <dialog
          aria-labelledby="vehicle-form-title"
          className="profile-modal"
          onCancel={(event) => {
            event.preventDefault();
            closeModal();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
          ref={dialogRef}
        >
          <div className="profile-modal-header">
            <div>
              <p className="eyebrow">Fleet record</p>
              <h2 id="vehicle-form-title">
                {editingVehicle ? "Edit vehicle" : "Add a vehicle"}
              </h2>
            </div>
            <button
              aria-label="Close vehicle form"
              className="profile-modal-close"
              onClick={closeModal}
              type="button"
            >
              ×
            </button>
          </div>
          <form
            className="data-form"
            key={editingVehicle?.id ?? "new-vehicle"}
            onSubmit={handleSubmit}
            ref={formRef}
          >
            <div className="field">
              <label htmlFor="vehicle-registration">Registration</label>
              <input
                defaultValue={editingVehicle?.registration ?? ""}
                id="vehicle-registration"
                name="registration"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="vehicle-type">Vehicle type</label>
              <select
                defaultValue={editingVehicle?.vehicleType ?? "Covered mini truck"}
                id="vehicle-type"
                name="vehicleType"
              >
                <option>Covered mini truck</option>
                <option>Open goods vehicle</option>
                <option>Refrigerated van</option>
                <option>Small cargo auto</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="vehicle-payload">Payload limit (kg)</label>
              <input
                defaultValue={editingVehicle?.payloadKg ?? ""}
                id="vehicle-payload"
                name="payloadKg"
                type="number"
                min="1"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="vehicle-cargo">Suitable cargo</label>
              <select
                defaultValue={editingVehicle?.cargoCategories[0] ?? "vegetables"}
                id="vehicle-cargo"
                name="cargoCategory"
              >
                <option value="vegetables">Vegetables</option>
                <option value="grains">Grains</option>
                <option value="fruit">Fruit</option>
                <option value="mixed">Mixed produce</option>
              </select>
            </div>
            {editingVehicle && (
              <div className="field">
                <label htmlFor="vehicle-status">Vehicle status</label>
                <select
                  defaultValue={editingVehicle.status}
                  id="vehicle-status"
                  name="status"
                >
                  <option value="active">Active</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            )}
            <div className="field form-field-wide">
              <label htmlFor="vehicle-features">Handling features</label>
              <input
                defaultValue={editingVehicle?.features.join(", ") ?? ""}
                id="vehicle-features"
                name="features"
                placeholder="Covered cargo, easy loading"
              />
            </div>
            <div className="field form-field-wide">
              <label>Vehicle photo</label>
              <div className="photo-upload-row">
                {photoDraft ? (
                  <img
                    className="photo-preview"
                    src={photoDraft}
                    alt="Vehicle preview"
                  />
                ) : null}
                <label className="photo-file-label">
                  Upload vehicle photo
                  <input
                    accept="image/*"
                    className="photo-file-input"
                    onChange={handleNewVehiclePhoto}
                    type="file"
                  />
                </label>
                {photoDraft ? (
                  <>
                    <button
                      className="text-button"
                      disabled={inspectingPhoto}
                      onClick={() => void handleInspectVehiclePhoto()}
                      type="button"
                    >
                      {inspectingPhoto ? "Detecting…" : "✨ AI Detect"}
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setPhotoDraft("")}
                      type="button"
                    >
                      Remove
                    </button>
                  </>
                ) : null}
              </div>
            </div>
            <div className="field">
              <label htmlFor="vehicle-rc">RC / Permit Number (auto-verifies)</label>
              <input
                defaultValue={editingVehicle?.rcNumber ?? ""}
                id="vehicle-rc"
                name="rcNumber"
                placeholder="e.g. TN49RC2026"
              />
            </div>
            <p className="form-owner">
              Enter a valid RC number (6+ chars) to mark this vehicle verified.
            </p>
            <div className="form-actions">
              <button
                className="button button--quiet"
                type="button"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button className="button" type="submit">
                {editingVehicle ? "Save changes" : "Add vehicle"}
              </button>
            </div>
          </form>
        </dialog>
      )}

      <div className="vehicle-grid">
        {visibleVehicles.map((vehicle) => {
          const owner = users.find((user) => user.id === vehicle.ownerId);

          return (
            <article className="vehicle-card" key={vehicle.id}>
              {vehicle.photoUrl ? (
                <img
                  className="vehicle-photo"
                  src={vehicle.photoUrl}
                  alt={`${vehicle.vehicleType} ${vehicle.registration}`}
                />
              ) : null}
              <div className="vehicle-card-heading">
                <span className="vehicle-icon" aria-hidden="true">
                  ▰
                </span>
                <StatusPill status={vehicle.verified ? "verified" : "unverified"} />
              </div>
              <p className="eyebrow">{vehicle.registration}</p>
              <h2>{vehicle.vehicleType}</h2>
              <div className="card-media-row">
                {owner?.photoUrl ? (
                  <img
                    className="card-avatar-thumb"
                    src={owner.photoUrl}
                    alt={owner.name}
                  />
                ) : null}
                <p className="vehicle-owner">{owner?.name ?? "Fleet vehicle"}</p>
              </div>
              <div className="vehicle-specs">
                <div>
                  <span>Payload limit</span>
                  <strong>{vehicle.payloadKg.toLocaleString("en-IN")} kg</strong>
                </div>
                <div>
                  <span>Current status</span>
                  <strong className="capitalize">{vehicle.status}</strong>
                </div>
                {vehicle.rcNumber && (
                  <div>
                    <span>RC Number</span>
                    <strong>{vehicle.rcNumber}</strong>
                  </div>
                )}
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
              {activeRole === "driver" &&
                (journeys.some(
                  (j) => j.vehicleId === vehicle.id && j.status === "in_transit",
                ) ? (
                  <p className="muted-copy" style={{ margin: "8px 0 0", fontSize: 12.5 }}>
                    In transit · editing &amp; deletion locked
                  </p>
                ) : (
                  <div className="role-action-row">
                    <button
                      aria-label={`Edit ${vehicle.registration}`}
                      className="icon-button"
                      title="Edit"
                      type="button"
                      onClick={() => setEditingVehicle(vehicle)}
                    >
                      <EditIcon />
                    </button>
                    <button
                      aria-label={`Delete ${vehicle.registration}`}
                      className="icon-button icon-button--danger"
                      title="Delete"
                      type="button"
                      onClick={() =>
                        void deleteVehicle(vehicle.id)
                          .then(() => showToast("Vehicle deleted.", "success"))
                          .catch((error) =>
                            showToast(
                              error instanceof Error
                                ? error.message
                                : "Could not delete vehicle.",
                              "error",
                            ),
                          )
                      }
                    >
                      <TrashIcon />
                    </button>
                  </div>
                ))}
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
