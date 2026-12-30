import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePrototypeData } from "../data/PrototypeDataContext";
import StatusPill from "../components/StatusPill";

export default function ProfilePage() {
  const { currentFarmer, activeRole, activeDriver, vehicles, updateProfile } =
    usePrototypeData();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  if (activeRole === "driver" && activeDriver) {
    const driverVehicles = vehicles.filter(
      (vehicle) => vehicle.ownerId === activeDriver.id,
    );
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <p className="eyebrow">Account settings</p>
            <h1>Driver profile</h1>
            <p className="intro-copy">
              Your transport provider details stored in MongoDB.
            </p>
          </div>
        </div>

        <section className="profile-card" aria-labelledby="driver-profile-name">
          <div className="profile-avatar" aria-hidden="true">
            {activeDriver.name
              .split(" ")
              .map((part) => part[0])
              .join("")}
          </div>
          <div className="profile-heading">
            <p className="eyebrow">Driver account</p>
            <h2 id="driver-profile-name">{activeDriver.name}</h2>
            <span>
              {driverVehicles.length} registered vehicle
              {driverVehicles.length === 1 ? "" : "s"}
            </span>
          </div>
          <StatusPill
            status={activeDriver.verified ? "verified" : "unverified"}
          />
        </section>

        <section className="panel profile-details" aria-labelledby="driver-details-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Account information</p>
              <h2 id="driver-details-title">Contact and region</h2>
            </div>
            <span className="sample-label">Database profile</span>
          </div>
          <dl className="profile-grid">
            <div>
              <dt>Home region</dt>
              <dd>{activeDriver.homeRegion}</dd>
            </div>
            <div>
              <dt>Mobile number</dt>
              <dd>{activeDriver.phone}</dd>
            </div>
            <div>
              <dt>Account type</dt>
              <dd>Driver</dd>
            </div>
            <div>
              <dt>Assigned vehicles</dt>
              <dd>
                {driverVehicles.map((v) => v.registration).join(", ") || "None"}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    );
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isEditing && !dialog.open) dialog.showModal();
    if (!isEditing && dialog.open) dialog.close();
  }, [isEditing]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSaving(true);
    setNotice("");
    setFormError("");

    try {
      await updateProfile({
        name: String(formData.get("name")).trim(),
        farmName: String(formData.get("farmName")).trim(),
        phone: String(formData.get("phone")).trim(),
        homeRegion: String(formData.get("homeRegion")).trim(),
      });
      setIsEditing(false);
      setNotice("Profile updated.");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Could not update your profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Account settings</p>
          <h1>Profile</h1>
          <p className="intro-copy">
            Your farmer and farm details used for transport requests.
          </p>
        </div>
        <button
          className="button"
          type="button"
          onClick={() => {
            setNotice("");
            setFormError("");
            setIsEditing((editing) => !editing);
          }}
        >
          {isEditing ? "Close editor" : "Edit profile"}
        </button>
      </div>

      {notice ? (
        <p className="inline-notice" role="status">
          {notice}
        </p>
      ) : null}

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
                Update your contact and farm details.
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
          <form className="data-form" onSubmit={handleSubmit}>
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
            {formError ? (
              <p className="form-notice form-notice--error" role="alert">
                {formError}
              </p>
            ) : null}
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
          {currentFarmer.name
            .split(" ")
            .map((part) => part[0])
            .join("")}
        </div>
        <div className="profile-heading">
          <p className="eyebrow">Farmer account</p>
          <h2 id="profile-name">{currentFarmer.name}</h2>
          <span>{currentFarmer.farmName}</span>
        </div>
        <StatusPill status={currentFarmer.verified ? "verified" : "unverified"} />
      </section>

      <section className="panel profile-details" aria-labelledby="details-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Account information</p>
            <h2 id="details-title">Contact and region</h2>
          </div>
          <span className="sample-label">Database profile</span>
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
            <dt>Account type</dt>
            <dd>Farmer</dd>
          </div>
        </dl>
      </section>
      <p className="prototype-note">
        This starter profile is stored in the shared database. Identity checks
        are not connected to an external verification service.
      </p>
    </div>
  );
}
