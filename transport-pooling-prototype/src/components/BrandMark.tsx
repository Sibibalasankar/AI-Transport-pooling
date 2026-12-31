interface BrandMarkProps {
  className?: string;
  /** Use "pill" on dark backgrounds so the dark-green logo stays crisp and legible. */
  variant?: "default" | "pill";
}

export default function BrandMark({
  className = "",
  variant = "default",
}: BrandMarkProps) {
  return (
    <span
      className={`brand-logo${variant === "pill" ? " brand-logo--pill" : ""}${className ? ` ${className}` : ""}`}
    >
      <img
        src="/Fieldfare%20Farmland%20Road%20Logo.png"
        alt="Fieldfare"
        className="brand-logo-img"
      />
    </span>
  );
}
