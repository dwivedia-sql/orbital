import { CircuitSolveError } from './types';

/**
 * Solves the dense linear system A·x = b by Gaussian elimination with
 * partial pivoting. Inputs are copied, never mutated.
 *
 * Partial pivoting swaps in the row with the largest magnitude in the
 * current column before eliminating. Circuit matrices mix tiny
 * conductances (1e-9 S) with large ones (1000 S for a closed switch), and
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

  for (let col = 0; col < n; col++) {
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

    if (pivotRow !== col) {
      [a[col], a[pivotRow]] = [a[pivotRow]!, a[col]!];
      [b[col], b[pivotRow]] = [b[pivotRow]!, b[col]!];
    }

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

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    const row = a[r]!;
    let sum = b[r]!;
    for (let c = r + 1; c < n; c++) sum -= row[c]! * x[c]!;
    x[r] = sum / row[r]!;
  }
  return x;
}
