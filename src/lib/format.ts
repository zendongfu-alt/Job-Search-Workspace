export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function formatShortDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(new Date(date));
}

export function formatDateTime(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function formatRelativeFreshness(date: string) {
  const diff = Math.round(
    (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diff <= 0) {
    return "Today";
  }

  if (diff === 1) {
    return "Yesterday";
  }

  return `${diff} days ago`;
}

export function percent(value: number) {
  return `${value}%`;
}
