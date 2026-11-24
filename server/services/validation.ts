export class CommerceError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
export function text(value: unknown, max: number, min = 1): string {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max || [...value].some(c => c.charCodeAt(0) < 32 && !['\t', '\n', '\r'].includes(c))) throw new CommerceError(400, 'Texto inválido')
  return value.trim()
}
export function integer(value: unknown, max = 2_000_000_000, min = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw new CommerceError(400, 'Número inválido')
  return value
}
export function choice<T extends string>(value: unknown, choices: readonly T[]): T {
  if (!choices.includes(value as T)) throw new CommerceError(400, 'Opção inválida')
  return value as T
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new CommerceError(400, 'Dados inválidos')
  return value as Record<string, unknown>
}
export function slug(value: unknown): string {
  const result = text(value, 160)
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result)) throw new CommerceError(400, 'Identificador inválido')
  return result
}
export function sku(value: unknown): string {
  const result = text(value, 64).toUpperCase()
  if (!/^[A-Z0-9_-]+$/.test(result)) throw new CommerceError(400, 'SKU inválido')
  return result
}
