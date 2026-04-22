import type { RawSeat, Seat, SeatPreferences } from '@autoseat/shared';

const STAGE_CENTER_X = 300;
const STAGE_Y = 0;

function calculateDistance(x: number, y: number): number {
  const dx = x - STAGE_CENTER_X;
  const dy = y - STAGE_Y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function scoreSeat(
  raw: RawSeat,
  preferences: SeatPreferences
): Seat {
  const distance = calculateDistance(raw.x, raw.y);

  const maxPrice = preferences.maxPrice > 0 ? preferences.maxPrice : 200;
  const priceScore = 1 - raw.price / maxPrice;
  const distanceScore = 1 - Math.min(distance / 500, 1);

  const rowBonus = preferences.preferredRows.includes(raw.row) ? 0.2 : 0;

  const score =
    priceScore * preferences.weightPrice +
    distanceScore * preferences.weightDistance +
    rowBonus;

  return {
    id: raw.id,
    row: raw.row,
    number: raw.number,
    price: raw.price,
    distance: Math.round(distance),
    score: Math.round(score * 1000) / 1000,
    available: raw.available,
  };
}

export function selectBestSeats(
  rawSeats: readonly RawSeat[],
  preferences: SeatPreferences,
  count: number
): readonly Seat[] {
  const availableSeats = rawSeats.filter((s) => s.available);

  if (availableSeats.length === 0) {
    return [];
  }

  const filteredByPrice =
    preferences.maxPrice > 0
      ? availableSeats.filter((s) => s.price <= preferences.maxPrice)
      : availableSeats;

  const seatsToScore =
    filteredByPrice.length > 0 ? filteredByPrice : availableSeats;

  const scored = seatsToScore.map((raw) => scoreSeat(raw, preferences));

  const sorted = [...scored].sort((a, b) => b.score - a.score);

  return sorted.slice(0, count);
}
