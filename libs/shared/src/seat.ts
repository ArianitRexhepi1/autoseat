export interface Seat {
  readonly id: string;
  readonly row: string;
  readonly number: number;
  readonly price: number;
  readonly distance: number;
  readonly score: number;
  readonly available: boolean;
}

export interface RawSeat {
  readonly id: string;
  readonly row: string;
  readonly number: number;
  readonly price: number;
  readonly x: number;
  readonly y: number;
  readonly available: boolean;
}

export interface SeatPreferences {
  readonly maxPrice: number;
  readonly preferredRows: readonly string[];
  readonly weightPrice: number;
  readonly weightDistance: number;
}
