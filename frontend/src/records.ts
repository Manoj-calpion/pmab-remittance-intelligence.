export type Pin = { to: string; label: string; object: string };

const FAVORITES = "pmab-favorites";
const RECENT = "pmab-recent";

function readPins(key: string): Pin[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((item) => item && typeof item.to === "string") : [];
  } catch {
    return [];
  }
}

function writePins(key: string, pins: Pin[]) {
  localStorage.setItem(key, JSON.stringify(pins.slice(0, 30)));
}

export function readFavorites() {
  return readPins(FAVORITES);
}

export function readRecent() {
  return readPins(RECENT);
}

export function isFavorite(to: string) {
  return readFavorites().some((item) => item.to === to);
}

export function toggleFavorite(pin: Pin) {
  const current = readFavorites();
  const exists = current.some((item) => item.to === pin.to);
  writePins(FAVORITES, exists ? current.filter((item) => item.to !== pin.to) : [pin, ...current]);
  return !exists;
}

export function rememberRecent(pin: Pin) {
  writePins(RECENT, [pin, ...readRecent().filter((item) => item.to !== pin.to)]);
}
