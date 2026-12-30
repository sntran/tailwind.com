function pick<T extends object, K extends keyof T>(value: T, key: K): T[K] {
  return value[key]!
}

export const sizes: Record<string, string> = { gutter: pick({ width: '13px' }, 'width') }
