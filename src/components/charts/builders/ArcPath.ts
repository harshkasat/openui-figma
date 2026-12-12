import { px } from "../support/ChartCanvas";

const TURN = Math.PI * 2;

/** SVG path data for circle parts. Angles are in turns (0 = top, clockwise). */
export class ArcPath {
  constructor(
    private readonly cx: number,
    private readonly cy: number,
  ) {}

  /** An open arc, to be stroked (radial bars and their tracks). */
  arc(radius: number, from: number, to: number): string {
    return `M${this.point(radius, from)}${this.sweep(radius, from, to, 1)}`;
  }

  /** A filled wedge, or a ring segment when `inner` is above 0 (donut). */
  wedge(outer: number, inner: number, from: number, to: number): string {
    const back = inner > 0 ? `L${this.point(inner, to)}${this.sweep(inner, to, from, 0)}` : `L${px(this.cx)} ${px(this.cy)}`;
    return `M${this.point(outer, from)}${this.sweep(outer, from, to, 1)}${back}Z`;
  }

  /** Arc commands from `from` to `to`, split so that a full circle still draws. */
  private sweep(radius: number, from: number, to: number, clockwise: 0 | 1): string {
    const pieces = Math.max(1, Math.ceil(Math.abs(to - from) / 0.4));
    let d = "";
    for (let i = 1; i <= pieces; i++) {
      d += `A${px(radius)} ${px(radius)} 0 0 ${clockwise} ${this.point(radius, from + ((to - from) * i) / pieces)}`;
    }
    return d;
  }

  private point(radius: number, turn: number): string {
    const angle = turn * TURN - Math.PI / 2;
    return `${px(this.cx + radius * Math.cos(angle))} ${px(this.cy + radius * Math.sin(angle))}`;
  }
}
