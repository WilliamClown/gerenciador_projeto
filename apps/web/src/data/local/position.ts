export const MIN_POSITION_GAP = 1e-6;

/** `positions` são as posições (ordenadas) da coluna de destino, sem a tarefa movida. */
export function positionForIndex(positions: readonly number[], index: number): number {
  if (positions.length === 0) return 0;
  const at = Math.min(Math.max(index, 0), positions.length);
  if (at === 0) return (positions[0] as number) - 1;
  if (at === positions.length) return (positions[positions.length - 1] as number) + 1;
  return ((positions[at - 1] as number) + (positions[at] as number)) / 2;
}

export function needsRenumber(positions: readonly number[]): boolean {
  for (let i = 1; i < positions.length; i += 1) {
    if ((positions[i] as number) - (positions[i - 1] as number) < MIN_POSITION_GAP) return true;
  }
  return false;
}
