import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import LanguageToggle from "../components/LanguageToggle";
import { useToast } from "../components/ToastContext";
import { usePrototypeData } from "../data/PrototypeDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import StatusPill from "../components/StatusPill";
import { readImageAsDataUrl } from "../utils/image";
import { formatDate, formatMoney } from "../utils/format";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function ProfilePage() {
  const {
    currentFarmer,
    activeRole,
    activeDriver,
    vehicles,
    journeys,
    loadRequests,
    bookings,
    updateProfile,
    updateDriverProfile,
  } = usePrototypeData();
  const { showToast } = useToast();
  const { logout } = useAuth();
  const { t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [photoDraft, setPhotoDraft] = useState<string | undefined>(undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isEditing && !dialog.open) {
      setPhotoDraft(
        activeRole === "driver" ? activeDriver?.photoUrl : currentFarmer.photoUrl,
      );
      dialog.showModal();
    }
    if (!isEditing && dialog.open) dialog.close();
  }, [activeDriver?.photoUrl, activeRole, currentFarmer.photoUrl, isEditing]);

  async function handlePhotoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setPhotoDraft(dataUrl);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not load image.",
        "error",
      );
    }
  }

  async function handleDriverSubmit(event: FormEvent<HTMLFormElement>) {
    if (!activeDriver) return;
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSaving(true);

    try {
      await updateDriverProfile(activeDriver.id, {
        name: String(formData.get("name")).trim(),
        phone: String(formData.get("phone")).trim(),
        homeRegion: String(formData.get("homeRegion")).trim(),
        ...(photoDraft !== undefined ? { photoUrl: photoDraft } : {}),
      });
      setIsEditing(false);
      showToast("Driver profile updated.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not update driver profile.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleFarmerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSaving(true);

    try {
      await updateProfile({
        name: String(formData.get("name")).trim(),
        farmName: String(formData.get("farmName")).trim(),
        phone: String(formData.get("phone")).trim(),
        homeRegion: String(formData.get("homeRegion")).trim(),
        ...(photoDraft !== undefined ? { photoUrl: photoDraft } : {}),
      });
      setIsEditing(false);
      showToast("Profile updated.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not update your profile.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (activeRole === "driver" && activeDriver) {
    const driverVehicles = vehicles.filter(
      (vehicle) => vehicle.ownerId === activeDriver.id,
    );
    const driverJourneys = journeys.filter(
      (journey) => journey.driverId === activeDriver.id,
    );
    const openSpaceKg = driverJourneys
      .filter((journey) => journey.status === "open")
      .reduce((sum, journey) => sum + journey.remainingCapacityKg, 0);
    const completedCount = driverJourneys.reduce(
      (sum, journey) => sum + journey.completedTrips,
      0,
    );

    return (
      <div className="page">
        <div className="page-header">
          <div>
            <p className="eyebrow">Account settings</p>
            <h1>{t("profile.driverTitle")}</h1>
            <p className="intro-copy">
              Your transport provider account, fleet summary, and contact details.
            </p>
          </div>
          <div className="role-action-row" style={{ marginTop: 0, alignItems: "center" }}>
            <LanguageToggle />
            <button
              className="button"
              type="button"
              onClick={() => setIsEditing((editing) => !editing)}
            >
              {isEditing ? t("profile.close") : t("profile.edit")}
            </button>
            <button
              className="button button--quiet"
              type="button"
              onClick={logout}
            >
              {t("topbar.signOut")}
            </button>
          </div>
        </div>

        {isEditing ? (
          <dialog
            aria-labelledby="edit-driver-title"
            className="profile-modal"
            onCancel={(event) => {
              event.preventDefault();
              setIsEditing(false);
            }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setIsEditing(false);
            }}
            ref={dialogRef}
          >
            <div className="profile-modal-header">
              <div>
                <p className="eyebrow">Account settings</p>
                <h2 id="edit-driver-title">Edit driver profile</h2>
              </div>
              <button
                aria-label="Close profile editor"
                className="profile-modal-close"
                disabled={isSaving}
                onClick={() => setIsEditing(false)}
                type="button"
              >
                ×
              </button>
            </div>
            <form className="data-form" onSubmit={handleDriverSubmit}>
              <div className="field">
                <label htmlFor="driver-name">Full name</label>
                <input
                  defaultValue={activeDriver.name}
                  id="driver-name"
                  maxLength={100}
                  name="name"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="driver-region">Home region</label>
                <input
                  defaultValue={activeDriver.homeRegion}
                  id="driver-region"
                  maxLength={100}
                  name="homeRegion"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="driver-phone">Mobile number</label>
                <input
                  defaultValue={activeDriver.phone}
                  id="driver-phone"
                  maxLength={40}
                  name="phone"
                  required
                  type="tel"
                />
              </div>
              <div className="field form-field-wide">
                <label>Profile photo</label>
                <div className="photo-upload-row">
                  {photoDraft ? (
                    <img
                      className="photo-preview"
                      src={photoDraft}
                      alt="Profile preview"
                    />
                  ) : null}
                  <label className="photo-file-label">
                    Upload photo
                    <input
                      accept="image/*"
                      className="photo-file-input"
                      onChange={handlePhotoFile}
                      type="file"
                    />
                  </label>
                  {photoDraft ? (
                    <button
                      className="text-button"
                      onClick={() => setPhotoDraft("")}
                      type="button"
                    >
                      Remove photo
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="form-actions">
                <button
                  className="button button--quiet"
                  disabled={isSaving}
                  onClick={() => setIsEditing(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button className="button" disabled={isSaving} type="submit">
                  {isSaving ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>
          </dialog>
        ) : null}

        <section className="profile-card" aria-labelledby="driver-profile-name">
          <div className="profile-avatar" aria-hidden="true">
            {activeDriver.photoUrl ? (
              <img
                className="avatar-img"
                src={activeDriver.photoUrl}
                alt={activeDriver.name}
              />
            ) : (
              getInitials(activeDriver.name)
            )}
          </div>
          <div className="profile-heading">
            <p className="eyebrow">Driver account</p>
            <h2 id="driver-profile-name">{activeDriver.name}</h2>
            <span>
              {activeDriver.homeRegion} · {activeDriver.phone}
            </span>
            <div className="profile-hero-meta">
              <span className="detail-chip">
                {driverVehicles.length} vehicle
                {driverVehicles.length === 1 ? "" : "s"}
              </span>
              <span className="detail-chip">
                {driverJourneys.length} route
                {driverJourneys.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <StatusPill
            status={activeDriver.verified ? "verified" : "unverified"}
          />
        </section>

        <section className="metric-grid" aria-label="Driver account summary" style={{ marginTop: 18 }}>
          <article className="metric-card">
            <span className="metric-label">Published routes</span>
            <strong>{driverJourneys.length}</strong>
            <span className="metric-footnote">Active &amp; planned routes</span>
          </article>
          <article className="metric-card">
            <span className="metric-label">Space available</span>
            <strong>{openSpaceKg.toLocaleString("en-IN")} kg</strong>
            <span className="metric-footnote">Across open routes</span>
          </article>
          <article className="metric-card">
            <span className="metric-label">Registered vehicles</span>
            <strong>{driverVehicles.length}</strong>
            <span className="metric-footnote">Active &amp; fleet records</span>
          </article>
          <article className="metric-card metric-card--highlight">
            <span className="metric-label">Completed trips</span>
            <strong>{completedCount}</strong>
            <span className="metric-footnote">Across driver routes</span>
          </article>
        </section>

        <div className="profile-layout-grid">
          <section className="panel" aria-labelledby="driver-details-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Account information</p>
                <h2 id="driver-details-title">Contact &amp; region</h2>
              </div>
              <span className="sample-label">Saved profile</span>
            </div>
            <dl className="profile-grid">
              <div>
                <dt>Full name</dt>
                <dd>{activeDriver.name}</dd>
              </div>
              <div>
                <dt>Home region</dt>
                <dd>{activeDriver.homeRegion}</dd>
              </div>
              <div>
                <dt>Mobile number</dt>
                <dd>{activeDriver.phone}</dd>
              </div>
              <div>
                <dt>Account role</dt>
                <dd>Driver</dd>
              </div>
            </dl>
          </section>

          <section className="panel" aria-labelledby="driver-fleet-title">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">My fleet</p>
                <h2 id="driver-fleet-title">Registered vehicles</h2>
              </div>
              <Link to="/vehicles">Manage fleet</Link>
            </div>
            <div className="compact-list">
              {driverVehicles.map((vehicle) => (
                <div className="profile-vehicle-row" key={vehicle.id}>
                  {vehicle.photoUrl ? (
                    <img
                      className="profile-vehicle-thumb"
                      src={vehicle.photoUrl}
                      alt={vehicle.vehicleType}
                    />
                  ) : null}
                  <div style={{ flex: 1 }}>
                    <strong>{vehicle.vehicleType}</strong>
                    <span className="table-subtext">
                      {vehicle.registration} ·{" "}
                      {vehicle.payloadKg.toLocaleString("en-IN")} kg
                    </span>
                  </div>
                  <StatusPill status={vehicle.status} />
                </div>
              ))}
              {driverVehicles.length === 0 && (
                <p className="muted-copy">No vehicles registered yet.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  const farmerLoads = loadRequests.filter(
    (load) => load.farmerId === currentFarmer.id,
  );
  const openLoadsCount = farmerLoads.filter(
    (load) => load.status === "open",
  ).length;
  const farmerBookings = bookings.filter(
    (booking) => booking.farmerId === currentFarmer.id,
  );
  const activeBookingsCount = farmerBookings.filter(
    (booking) =>
      booking.status === "accepted" || booking.status === "in_transit",
  ).length;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Account settings</p>
          <h1>{t("profile.farmerTitle")}</h1>
          <p className="intro-copy">
            Your farm details, contact information, and transport activity.
          </p>
        </div>
        <div className="role-action-row" style={{ marginTop: 0, alignItems: "center" }}>
          <LanguageToggle />
          <button
            className="button"
            type="button"
            onClick={() => setIsEditing((editing) => !editing)}
          >
            {isEditing ? t("profile.close") : t("profile.edit")}
          </button>
          <button
            className="button button--quiet"
            type="button"
            onClick={logout}
          >
            {t("topbar.signOut")}
          </button>
        </div>
      </div>

      {isEditing ? (
        <dialog
          aria-labelledby="edit-profile-title"
          className="profile-modal"
          onCancel={(event) => {
            event.preventDefault();
            setIsEditing(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsEditing(false);
          }}
          ref={dialogRef}
        >
          <div className="profile-modal-header">
            <div>
              <p className="eyebrow">Account settings</p>
              <h2 id="edit-profile-title">Edit profile</h2>
              <p className="profile-modal-copy">
                Update your contact, farm details, and photo.
              </p>
            </div>
            <button
              aria-label="Close profile editor"
              className="profile-modal-close"
              disabled={isSaving}
              onClick={() => setIsEditing(false)}
              type="button"
            >
              ×
            </button>
          </div>
          <form className="data-form" onSubmit={handleFarmerSubmit}>
            <div className="field">
              <label htmlFor="profile-name">Full name</label>
              <input
                autoComplete="name"
                autoFocus
                defaultValue={currentFarmer.name}
                id="profile-name"
                maxLength={100}
                name="name"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-farm">Farm name</label>
              <input
                defaultValue={currentFarmer.farmName}
                id="profile-farm"
                maxLength={100}
                name="farmName"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-region">Home region</label>
              <input
                defaultValue={currentFarmer.homeRegion}
                id="profile-region"
                maxLength={100}
                name="homeRegion"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-phone">Mobile number</label>
              <input
                autoComplete="tel"
                defaultValue={currentFarmer.phone}
                id="profile-phone"
                maxLength={40}
                name="phone"
                required
                type="tel"
              />
            </div>
            <div className="field form-field-wide">
              <label>Profile photo</label>
              <div className="photo-upload-row">
                {photoDraft ? (
                  <img
                    className="photo-preview"
                    src={photoDraft}
                    alt="Profile preview"
                  />
                ) : null}
                <label className="photo-file-label">
                  Upload photo
                  <input
                    accept="image/*"
                    className="photo-file-input"
                    onChange={handlePhotoFile}
                    type="file"
                  />
                </label>
                {photoDraft ? (
                  <button
                    className="text-button"
                    onClick={() => setPhotoDraft("")}
                    type="button"
                  >
                    Remove photo
                  </button>
                ) : null}
              </div>
            </div>
            <div className="form-actions">
              <button
                className="button button--quiet"
                disabled={isSaving}
                onClick={() => setIsEditing(false)}
                type="button"
              >
                Cancel
              </button>
              <button className="button" disabled={isSaving} type="submit">
                {isSaving ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        </dialog>
      ) : null}

      <section className="profile-card" aria-labelledby="profile-name">
        <div className="profile-avatar" aria-hidden="true">
          {currentFarmer.photoUrl ? (
            <img
              className="avatar-img"
              src={currentFarmer.photoUrl}
              alt={currentFarmer.name}
            />
          ) : (
            getInitials(currentFarmer.name)
          )}
        </div>
        <div className="profile-heading">
          <p className="eyebrow">Farmer account</p>
          <h2 id="profile-name">{currentFarmer.name}</h2>
          <span>
            {currentFarmer.farmName} · {currentFarmer.homeRegion}
          </span>
          <div className="profile-hero-meta">
            <span className="detail-chip">{currentFarmer.phone}</span>
            <span className="detail-chip">
              {farmerLoads.length} product load
              {farmerLoads.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
        <StatusPill status={currentFarmer.verified ? "verified" : "unverified"} />
      </section>

      <section className="metric-grid" aria-label="Farmer account summary" style={{ marginTop: 18 }}>
        <article className="metric-card">
          <span className="metric-label">Total products</span>
          <strong>{farmerLoads.length}</strong>
          <span className="metric-footnote">Posted load requests</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Open loads</span>
          <strong>{openLoadsCount}</strong>
          <span className="metric-footnote">Awaiting pickup</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">Total bookings</span>
          <strong>{farmerBookings.length}</strong>
          <span className="metric-footnote">Space requests made</span>
        </article>
        <article className="metric-card metric-card--highlight">
          <span className="metric-label">Active trips</span>
          <strong>{activeBookingsCount}</strong>
          <span className="metric-footnote">Accepted or in transit</span>
        </article>
      </section>

      <div className="profile-layout-grid">
        <section className="panel" aria-labelledby="details-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Account information</p>
              <h2 id="details-title">Contact &amp; farm details</h2>
            </div>
            <span className="sample-label">Saved profile</span>
          </div>
          <dl className="profile-grid">
            <div>
              <dt>Farm name</dt>
              <dd>{currentFarmer.farmName}</dd>
            </div>
            <div>
              <dt>Home region</dt>
              <dd>{currentFarmer.homeRegion}</dd>
            </div>
            <div>
              <dt>Mobile number</dt>
              <dd>{currentFarmer.phone}</dd>
            </div>
            <div>
              <dt>Account role</dt>
              <dd>Farmer</dd>
            </div>
          </dl>
        </section>

        <section className="panel" aria-labelledby="farmer-recent-loads-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Recent products</p>
              <h2 id="farmer-recent-loads-title">Latest load requests</h2>
            </div>
            <Link to="/loads">View all</Link>
          </div>
          <div className="compact-list">
            {farmerLoads.slice(0, 3).map((load) => (
              <div className="compact-row" key={load.id}>
                <div>
                  <strong>{load.cargoLabel}</strong>
                  <span>
                    {load.pickup} → {load.destination} · {load.weightKg} kg ·{" "}
                    {formatDate(load.requestedDate)} ·{" "}
                    {formatMoney(load.budget)}
                  </span>
                </div>
                <StatusPill status={load.status} />
              </div>
            ))}
            {farmerLoads.length === 0 && (
              <p className="muted-copy">No product loads posted yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
