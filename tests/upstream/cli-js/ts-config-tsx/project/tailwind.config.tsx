import type { Config } from 'tailwindcss'
import { sizes } from './sizes.tsx'

interface Colors {
  brand: string
}

const colors: Colors = { brand: '#0d9488' }

export default {
  content: [],
  theme: { extend: { colors: colors as Record<string, string>, spacing: sizes } },
} satisfies Config
