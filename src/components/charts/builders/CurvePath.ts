import { px } from "../support/ChartCanvas";

export type Point = [number, number];
export type CurveVariant = "linear" | "natural" | "step";

/** SVG path data through a run of points, in the three line styles of the standard library. */
export class CurvePath {
  static through(points: Point[], variant: CurveVariant = "linear"): string {
    if (points.length === 0) return "";
    if (variant === "step") return CurvePath.step(points);
    if (variant === "natural" && points.length > 2) return CurvePath.natural(points);
    return points.map(([x, y], index) => `${index ? "L" : "M"}${px(x)} ${px(y)}`).join("");
  }

  /** Steps that change level halfway between two points. */
  private static step(points: Point[]): string {
    let d = `M${px(points[0][0])} ${px(points[0][1])}`;
    for (let i = 1; i < points.length; i++) {
      d += `H${px((points[i - 1][0] + points[i][0]) / 2)}V${px(points[i][1])}`;
    }
    return `${d}H${px(points[points.length - 1][0])}`;
  }

  /** A natural cubic spline: smooth through every point, as cubic Béziers. */
  private static natural(points: Point[]): string {
    const [x1, x2] = CurvePath.controls(points.map((point) => point[0]));
    const [y1, y2] = CurvePath.controls(points.map((point) => point[1]));
    let d = `M${px(points[0][0])} ${px(points[0][1])}`;
    for (let i = 0; i < points.length - 1; i++) {
      d += `C${px(x1[i])} ${px(y1[i])} ${px(x2[i])} ${px(y2[i])} ${px(points[i + 1][0])} ${px(points[i + 1][1])}`;
    }
    return d;
  }

  /** Bézier control values for one coordinate: the tridiagonal system of a natural spline. */
  private static controls(v: number[]): [number[], number[]] {
    const n = v.length - 1;
    const first: number[] = new Array(n);
    const second: number[] = new Array(n);
    const diagonal: number[] = new Array(n);
    const right: number[] = new Array(n);
    diagonal[0] = 2;
    right[0] = v[0] + 2 * v[1];
    for (let i = 1; i < n - 1; i++) {
      diagonal[i] = 4;
      right[i] = 4 * v[i] + 2 * v[i + 1];
    }
    diagonal[n - 1] = 7;
    right[n - 1] = 8 * v[n - 1] + v[n];
    for (let i = 1; i < n; i++) {
      const factor = (i === n - 1 ? 2 : 1) / diagonal[i - 1];
      diagonal[i] -= factor;
      right[i] -= factor * right[i - 1];
    }
    first[n - 1] = right[n - 1] / diagonal[n - 1];
    for (let i = n - 2; i >= 0; i--) first[i] = (right[i] - first[i + 1]) / diagonal[i];
    second[n - 1] = (v[n] + first[n - 1]) / 2;
    for (let i = 0; i < n - 1; i++) second[i] = 2 * v[i + 1] - first[i + 1];
    return [first, second];
  }
}
