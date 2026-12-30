// The errors of Node.js for the modules of `assets/node.js`.

declare const globalThis: any

// The modules of the first bundle: the loader gives them (`modules.ts`).
export const util: any = globalThis.__tw_builtin('util')

// The end of the message of `ERR_INVALID_ARG_TYPE`.
export function received(value: any): string {
  if (value === null || value === undefined) return `Received ${value}`
  if (typeof value === 'function') return `Received function ${value.name}`
  if (typeof value === 'object') {
    if (value.constructor?.name) return `Received an instance of ${value.constructor.name}`
    return `Received ${util.inspect(value, { depth: -1 })}`
  }
  let text = util.inspect(value)
  if (text.length > 28) text = `${text.slice(0, 25)}...`
  return `Received type ${typeof value} (${text})`
}

export function nodeError(Base: ErrorConstructor, code: string, message: string): any {
  let error: any = new Base(message)
  error.code = code
  return error
}

export function argumentType(name: string, expected: string, value: unknown): any {
  let kind = name.includes('.') ? 'property' : 'argument'
  return nodeError(TypeError as any, 'ERR_INVALID_ARG_TYPE', `The "${name}" ${kind} must be ${expected}. ${received(value)}`)
}

export function outOfRange(name: string, range: string, value: unknown): any {
  let text = util.inspect(value)
  if (typeof value === 'number' && Number.isInteger(value) && Math.abs(value) > 2 ** 32) {
    text = String(value).replace(/\B(?=(\d{3})+$)/g, '_')
  }
  return nodeError(RangeError as any, 'ERR_OUT_OF_RANGE', `The value of "${name}" is out of range. It must be ${range}. Received ${text}`)
}

export function checkFunction(name: string, value: unknown) {
  if (typeof value !== 'function') throw argumentType(name, 'of type function', value)
}

export function checkInteger(name: string, value: any, min: number, max: number) {
  if (typeof value !== 'number') throw argumentType(name, 'of type number', value)
  if (!Number.isInteger(value)) throw outOfRange(name, 'an integer', value)
  if (value < min || value > max) throw outOfRange(name, `>= ${min} && <= ${max}`, value)
}

// A function of Node.js that this program does not have. The module has
// it, so an `import` of the name works, and a call gives the reason.
export function unavailable(name: string, reason: string): (...args: unknown[]) => never {
  let fn = function () {
    throw nodeError(Error, 'ERR_FEATURE_UNAVAILABLE_ON_PLATFORM', `${name} is not available: ${reason}.`)
  }
  Object.defineProperty(fn, 'name', { value: name.split('.').pop() })
  return fn
}
