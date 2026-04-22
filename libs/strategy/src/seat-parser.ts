import type { RawSeat } from '@autoseat/shared';

export function parseSeatMap(svgContent: string): readonly RawSeat[] {
  const seatPattern =
    /<circle[^>]*id="([^"]*)"[^>]*cx="([^"]*)"[^>]*cy="([^"]*)"[^>]*data-row="([^"]*)"[^>]*data-number="([^"]*)"[^>]*data-price="([^"]*)"[^>]*data-available="([^"]*)"[^>]*\/?>/g;

  const seats: RawSeat[] = [];
  let match: RegExpExecArray | null;

  while ((match = seatPattern.exec(svgContent)) !== null) {
    const [, id, cx, cy, row, number, price, available] = match;
    seats.push({
      id,
      row,
      number: parseInt(number, 10),
      price: parseFloat(price),
      x: parseFloat(cx),
      y: parseFloat(cy),
      available: available === 'true',
    });
  }

  return seats;
}

export function generateMockSeatMap(rows: number, seatsPerRow: number): string {
  const rowLabels = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const circles: string[] = [];

  for (let r = 0; r < rows; r++) {
    const row = rowLabels[r];
    for (let s = 1; s <= seatsPerRow; s++) {
      const cx = s * 30;
      const cy = (r + 1) * 30;
      const price = r < 3 ? 150 : r < 6 ? 100 : 60;
      const available = Math.random() > 0.2;
      circles.push(
        `<circle id="seat-${row}${s}" cx="${cx}" cy="${cy}" r="10" ` +
          `data-row="${row}" data-number="${s}" data-price="${price}" ` +
          `data-available="${available}" />`
      );
    }
  }

  return `<svg viewBox="0 0 ${(seatsPerRow + 1) * 30} ${(rows + 1) * 30}">\n${circles.join('\n')}\n</svg>`;
}
