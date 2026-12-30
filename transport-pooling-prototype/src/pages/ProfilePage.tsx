import { usePrototypeData } from "../data/PrototypeDataContext";
import StatusPill from "../components/StatusPill";

export default function ProfilePage() {
  const { currentFarmer } = usePrototypeData();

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
      </div>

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
