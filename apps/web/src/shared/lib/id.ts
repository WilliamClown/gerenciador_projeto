/** Exige contexto seguro (HTTPS ou localhost). */
export function createId(): string {
  return crypto.randomUUID();
}
