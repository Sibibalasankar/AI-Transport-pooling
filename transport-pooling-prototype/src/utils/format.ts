export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function toDateInputValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

export function getFutureDateInputValue(dayOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  return toDateInputValue(date);
}

export function statusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

export function cargoLabel(category: string): string {
  const labels: Record<string, string> = {
    vegetables: "Vegetables",
    grains: "Grains",
    fruit: "Fruit",
    mixed: "Mixed produce",
  };
  return labels[category] ?? category;
}
