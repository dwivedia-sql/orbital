import { CircuitSolveError } from './types';

/**
 * Solves the dense linear system A·x = b by Gaussian elimination with
 * partial pivoting. Inputs are copied, never mutated.
 *
 * This is the elimination method from Algebra 2, done by a loop:
 *
 *   1. Forward elimination: use row 1 to cancel the first unknown out of
 *      every row below it, then use row 2 to cancel the second unknown
 *      out of the rows below that, and so on. The matrix ends up
 *      "upper triangular": the last row has one unknown, the row above
 *      it has two, and so on.
 *   2. Back substitution: solve the last row (one unknown), plug that
 *      value into the row above, and work upward.
 *
 * Tiny example:   x + y = 10        subtract 2 × row 1     x + y = 10
 *                2x + 3y = 25       from row 2 →               y = 5
 *                then back-substitute: x = 10 − 5 = 5.
 *
 * Partial pivoting swaps in the row with the largest magnitude in the
 * current column before eliminating. Circuit matrices mix tiny
 * conductances (1e-9 S) with large ones (333 S for a closed switch), and
 * without pivoting the round-off from dividing by a small pivot would
 * swamp the answer.
 *
 * Complexity is O(n³), which is trivial for station-sized circuits
 * (n ≈ 12). A sparse LU factorization would only pay off past ~1000 nodes.
 */
export function solveLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const a = matrix.map((row) => row.slice());
  const b = rhs.slice();

  // ── Forward elimination, one column (one unknown) at a time ──
  for (let col = 0; col < n; col++) {
    // Pivoting: find the row with the biggest number in this column and
    // use it to eliminate. Dividing by a tiny number magnifies rounding
    // errors, so we always divide by the largest available one.
    let pivotRow = col;
    let pivotMag = Math.abs(a[col]![col]!);
    for (let r = col + 1; r < n; r++) {
      const mag = Math.abs(a[r]![col]!);
      if (mag > pivotMag) {
        pivotMag = mag;
        pivotRow = r;
      }
    }

    if (pivotMag < 1e-14) {
      throw new CircuitSolveError(
        'Circuit matrix is singular. Check for loops of ideal voltage sources.',
      );
    }

    // Swapping two equations doesn't change the answer, only their order.
    if (pivotRow !== col) {
      [a[col], a[pivotRow]] = [a[pivotRow]!, a[col]!];
      [b[col], b[pivotRow]] = [b[pivotRow]!, b[col]!];
    }

    // Cancel this column's unknown from every row below the pivot row:
    // row_r = row_r − factor × pivot_row, with the factor chosen so the
    // entry in this column becomes exactly zero (the "2 ×" in the example).
    const pivotRowValues = a[col]!;
    const pivot = pivotRowValues[col]!;
    for (let r = col + 1; r < n; r++) {
      const row = a[r]!;
      const factor = row[col]! / pivot;
      if (factor === 0) continue;
      for (let c = col; c < n; c++) {
        row[c] = row[c]! - factor * pivotRowValues[c]!;
      }
      b[r] = b[r]! - factor * b[col]!;
    }
  }

  // ── Back substitution, from the last row upward ──
  // Each row is: row[r]·x[r] + (terms for unknowns already solved) = b[r],
  // so x[r] = (b[r] − those known terms) ÷ row[r].
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    const row = a[r]!;
    let sum = b[r]!;
    for (let c = r + 1; c < n; c++) sum -= row[c]! * x[c]!;
    x[r] = sum / row[r]!;
  }
  return x;
}
