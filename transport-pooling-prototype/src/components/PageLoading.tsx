export default function PageLoading({
  label = "Loading your page",
}: {
  label?: string;
}) {
  return (
    <div className="page-loading" role="status" aria-live="polite" aria-busy="true">
      <div className="loading-symbol" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <strong>{label}</strong>
      <span className="loading-copy">Getting your transport details ready</span>
      <span className="loading-track" aria-hidden="true">
        <span />
      </span>
    </div>
  );
}
