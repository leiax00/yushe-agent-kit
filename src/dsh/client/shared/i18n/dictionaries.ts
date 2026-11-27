import { zh } from './locales/zh'
import { en } from './locales/en'

export const DICTIONARIES = { zh, en } as const
export type { Dictionary, MessageKey } from './locales/zh'
export type Locale = keyof typeof DICTIONARIES
