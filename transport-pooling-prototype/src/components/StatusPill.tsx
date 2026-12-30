import { statusLabel } from "../utils/format";

export default function StatusPill({ status }: { status: string }) {
  return (
    <span className={`status-pill status-pill--${status}`}>
      {statusLabel(status)}
    </span>
  );
}
