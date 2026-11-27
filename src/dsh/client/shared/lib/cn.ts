/** 拼类名：假值跳过（we-portal 的 cn 同义）。 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
