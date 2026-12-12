const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** One month of a calendar, with dates as ISO text (YYYY-MM-DD). No `Intl`, no time zones. */
export class CalendarMonth {
  constructor(
    readonly year: number,
    /** 0 = January. */
    readonly month: number,
  ) {}

  /** The month of an ISO date or "YYYY-MM" key; `fallback` when the text is not a date. */
  static of(text: unknown, fallback: CalendarMonth): CalendarMonth {
    const match = /^(\d{4})-(\d{2})/.exec(typeof text === "string" ? text : "");
    const month = match ? Number(match[2]) - 1 : -1;
    return match && month >= 0 && month < 12 ? new CalendarMonth(Number(match[1]), month) : fallback;
  }

  static today(): CalendarMonth {
    const now = new Date();
    return new CalendarMonth(now.getFullYear(), now.getMonth());
  }

  get key(): string {
    return `${this.year}-${String(this.month + 1).padStart(2, "0")}`;
  }

  get title(): string {
    return `${MONTHS[this.month]} ${this.year}`;
  }

  shift(months: number): CalendarMonth {
    const index = this.year * 12 + this.month + months;
    return new CalendarMonth(Math.floor(index / 12), ((index % 12) + 12) % 12);
  }

  iso(day: number): string {
    return `${this.key}-${String(day).padStart(2, "0")}`;
  }

  /** Weeks from Sunday to Saturday; null where a cell belongs to another month. */
  weeks(): (number | null)[][] {
    const first = new Date(Date.UTC(this.year, this.month, 1)).getUTCDay();
    const days = new Date(Date.UTC(this.year, this.month + 1, 0)).getUTCDate();
    const cells: (number | null)[] = [
      ...Array.from({ length: first }, () => null),
      ...Array.from({ length: days }, (_, index) => index + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
  }
}
