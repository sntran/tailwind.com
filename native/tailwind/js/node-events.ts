// The module `events` of Node.js 22 (`lib/events.js`). `EventEmitter` is a
// function and not a class: old code calls it (`EventEmitter.call(this)`).
import { argumentType, checkFunction, nodeError, outOfRange, util } from './node-errors'

type Listener = ((...args: any[]) => any) & { listener?: Function }

const errorMonitor = Symbol('events.errorMonitor')
const captureRejection = Symbol.for('nodejs.rejection')
const kCapture = Symbol('kCapture')

let defaultMaxListeners = 10

function checkMaxListeners(name: string, value: any) {
  if (typeof value !== 'number') throw argumentType(name, 'of type number', value)
  if (!(value >= 0)) throw outOfRange(name, '>= 0', value)
}

const EventEmitter: any = function EventEmitter(this: any, options?: any) {
  EventEmitter.init.call(this, options)
}

EventEmitter.prototype._events = undefined
EventEmitter.prototype._eventsCount = 0
EventEmitter.prototype._maxListeners = undefined
Object.defineProperty(EventEmitter.prototype, kCapture, { value: false, writable: true, enumerable: false })

EventEmitter.init = function (this: any, options?: any) {
  if (this._events === undefined || this._events === Object.getPrototypeOf(this)._events) {
    this._events = Object.create(null)
    this._eventsCount = 0
  }
  this._maxListeners = this._maxListeners || undefined
  if (options?.captureRejections) {
    if (typeof options.captureRejections !== 'boolean') {
      throw argumentType('options.captureRejections', 'of type boolean', options.captureRejections)
    }
    this[kCapture] = true
  } else {
    this[kCapture] = EventEmitter.prototype[kCapture]
  }
}

function maxListeners(emitter: any): number {
  return emitter._maxListeners === undefined ? defaultMaxListeners : emitter._maxListeners
}

EventEmitter.prototype.setMaxListeners = function (n: number) {
  checkMaxListeners('setMaxListeners', n)
  this._maxListeners = n
  return this
}

EventEmitter.prototype.getMaxListeners = function () {
  return maxListeners(this)
}

// A promise that a listener gives, with `captureRejections`.
function capture(emitter: any, promise: any, type: string | symbol, args: unknown[]) {
  if (!emitter[kCapture]) return
  try {
    if (typeof promise.then === 'function') {
      promise.then(undefined, (error: unknown) => {
        ;(globalThis as any).process.nextTick(() => {
          if (typeof emitter[captureRejection] === 'function') {
            emitter[captureRejection](error, type, ...args)
            return
          }
          // An error of the listener of `error` must not come here again.
          let previous = emitter[kCapture]
          try {
            emitter[kCapture] = false
            emitter.emit('error', error)
          } finally {
            emitter[kCapture] = previous
          }
        })
      })
    }
  } catch (error) {
    emitter.emit('error', error)
  }
}

EventEmitter.prototype.emit = function (type: string | symbol, ...args: any[]): boolean {
  let events = this._events
  if (type === 'error') {
    if (events !== undefined && events[errorMonitor] !== undefined) this.emit(errorMonitor, ...args)
    if (events === undefined || events.error === undefined) {
      let error = args[0]
      if (error instanceof Error) throw error
      let text
      try {
        text = util.inspect(error)
      } catch {
        text = error
      }
      let unhandled = nodeError(Error, 'ERR_UNHANDLED_ERROR', `Unhandled error. (${text})`)
      unhandled.context = error
      throw unhandled
    }
  }
  let handler = events?.[type]
  if (handler === undefined) return false
  // A copy: a listener can add or remove listeners.
  for (let listener of typeof handler === 'function' ? [handler] : [...handler]) {
    let result = Reflect.apply(listener, this, args)
    if (result !== undefined && result !== null) capture(this, result, type, args)
  }
  return true
}

function add(emitter: any, type: string | symbol, listener: Listener, first: boolean) {
  checkFunction('listener', listener)
  let events = emitter._events
  if (events === undefined) {
    events = emitter._events = Object.create(null)
    emitter._eventsCount = 0
  } else if (events.newListener !== undefined) {
    emitter.emit('newListener', type, listener.listener ?? listener)
    events = emitter._events
  }
  let existing = events[type]
  if (existing === undefined) {
    events[type] = listener
    ++emitter._eventsCount
    return emitter
  }
  if (typeof existing === 'function') existing = events[type] = first ? [listener, existing] : [existing, listener]
  else if (first) existing.unshift(listener)
  else existing.push(listener)

  let limit = maxListeners(emitter)
  if (limit > 0 && existing.length > limit && !existing.warned) {
    existing.warned = true
    let warning: any = new Error(
      `Possible EventEmitter memory leak detected. ${existing.length} ${String(type)} listeners added to ${util.inspect(emitter, { depth: -1 })}. MaxListeners is ${limit}. Use emitter.setMaxListeners() to increase limit`,
    )
    warning.name = 'MaxListenersExceededWarning'
    warning.emitter = emitter
    warning.type = type
    warning.count = existing.length
    ;(globalThis as any).process.emitWarning(warning)
  }
  return emitter
}

function onceWrapper(emitter: any, type: string | symbol, listener: Listener): Listener {
  checkFunction('listener', listener)
  let fired = false
  let wrapped: Listener = function (this: any, ...args: unknown[]) {
    if (fired) return
    emitter.removeListener(type, wrapped)
    fired = true
    return Reflect.apply(listener, emitter, args)
  }
  wrapped.listener = listener
  Object.defineProperty(wrapped, 'name', { value: 'bound onceWrapper', configurable: true })
  return wrapped
}

EventEmitter.prototype.addListener = function (type: string | symbol, listener: Listener) {
  return add(this, type, listener, false)
}
EventEmitter.prototype.on = EventEmitter.prototype.addListener
EventEmitter.prototype.prependListener = function (type: string | symbol, listener: Listener) {
  return add(this, type, listener, true)
}
EventEmitter.prototype.once = function (type: string | symbol, listener: Listener) {
  return this.on(type, onceWrapper(this, type, listener))
}
EventEmitter.prototype.prependOnceListener = function (type: string | symbol, listener: Listener) {
  return this.prependListener(type, onceWrapper(this, type, listener))
}

EventEmitter.prototype.removeListener = function (type: string | symbol, listener: Listener) {
  checkFunction('listener', listener)
  let events = this._events
  let list = events?.[type]
  if (list === undefined) return this
  if (list === listener || list.listener === listener) {
    this._eventsCount--
    if (this._eventsCount === 0) this._events = Object.create(null)
    else delete events[type]
    if (events.removeListener) this.emit('removeListener', type, list.listener ?? listener)
  } else if (typeof list !== 'function') {
    let position = list.findLastIndex((item: Listener) => item === listener || item.listener === listener)
    if (position < 0) return this
    list.splice(position, 1)
    if (list.length === 1) events[type] = list[0]
    if (events.removeListener !== undefined) this.emit('removeListener', type, listener)
  }
  return this
}
EventEmitter.prototype.off = EventEmitter.prototype.removeListener

EventEmitter.prototype.removeAllListeners = function (...types: (string | symbol)[]) {
  let events = this._events
  if (events === undefined) return this
  let [type] = types
  if (events.removeListener === undefined) {
    if (types.length === 0) {
      this._events = Object.create(null)
      this._eventsCount = 0
    } else if (events[type] !== undefined) {
      if (--this._eventsCount === 0) this._events = Object.create(null)
      else delete events[type]
    }
    return this
  }
  if (types.length === 0) {
    for (let key of Reflect.ownKeys(events)) {
      if (key !== 'removeListener') this.removeAllListeners(key)
    }
    this.removeAllListeners('removeListener')
    this._events = Object.create(null)
    this._eventsCount = 0
    return this
  }
  let listeners = events[type]
  if (typeof listeners === 'function') this.removeListener(type, listeners)
  else if (listeners !== undefined) for (let i = listeners.length - 1; i >= 0; i--) this.removeListener(type, listeners[i])
  return this
}

function listenersOf(emitter: any, type: string | symbol): Listener[] {
  let list = emitter._events?.[type]
  return list === undefined ? [] : typeof list === 'function' ? [list] : [...list]
}

EventEmitter.prototype.listeners = function (type: string | symbol) {
  return listenersOf(this, type).map((item) => item.listener ?? item)
}
EventEmitter.prototype.rawListeners = function (type: string | symbol) {
  return listenersOf(this, type)
}
EventEmitter.prototype.listenerCount = function (type: string | symbol, listener?: Listener) {
  let list = listenersOf(this, type)
  return listener == null ? list.length : list.filter((item) => item === listener || item.listener === listener).length
}
EventEmitter.prototype.eventNames = function () {
  return this._eventsCount > 0 ? Reflect.ownKeys(this._events) : []
}

function abortError(signal: any): any {
  let error = nodeError(Error, 'ABORT_ERR', 'The operation was aborted')
  if (signal?.reason !== undefined) error.cause = signal.reason
  error.name = 'AbortError'
  return error
}

function checkSignal(signal: any) {
  if (signal !== undefined && (signal === null || typeof signal !== 'object' || !('aborted' in signal))) {
    throw argumentType('options.signal', 'an instance of AbortSignal', signal)
  }
}

function listen(emitter: any, type: string | symbol, listener: any, once = false) {
  if (typeof emitter?.on === 'function') {
    if (once) emitter.once(type, listener)
    else emitter.on(type, listener)
  } else if (typeof emitter?.addEventListener === 'function') emitter.addEventListener(type, listener, { once })
  else throw argumentType('emitter', 'an instance of EventEmitter', emitter)
}

function unlisten(emitter: any, type: string | symbol, listener: any) {
  if (typeof emitter?.removeListener === 'function') emitter.removeListener(type, listener)
  else emitter?.removeEventListener?.(type, listener)
}

// A promise for the arguments of the next event.
async function once(emitter: any, type: string | symbol, options: any = {}): Promise<unknown[]> {
  if (options === null || typeof options !== 'object') throw argumentType('options', 'of type object', options)
  let { signal } = options
  checkSignal(signal)
  if (signal?.aborted) throw abortError(signal)
  return new Promise((resolve, reject) => {
    let onError = (error: unknown) => {
      unlisten(emitter, type, onEvent)
      signal?.removeEventListener('abort', onAbort)
      reject(error)
    }
    let onEvent = (...args: unknown[]) => {
      unlisten(emitter, 'error', onError)
      signal?.removeEventListener('abort', onAbort)
      resolve(args)
    }
    let onAbort = () => {
      unlisten(emitter, type, onEvent)
      unlisten(emitter, 'error', onError)
      reject(abortError(signal))
    }
    listen(emitter, type, onEvent, true)
    if (type !== 'error' && typeof emitter.once === 'function') emitter.once('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

// An asynchronous iterator over the events.
function on(emitter: any, type: string | symbol, options: any = {}): any {
  if (options === null || typeof options !== 'object') throw argumentType('options', 'of type object', options)
  let { signal } = options
  checkSignal(signal)
  if (signal?.aborted) throw abortError(signal)
  let values: unknown[][] = []
  let waiting: { resolve: (value: any) => void; reject: (error: unknown) => void }[] = []
  let failure: { error: unknown } | null = null
  let finished = false
  let closeEvents: string[] = options.close ?? []

  let onEvent = (...args: unknown[]) => {
    let next = waiting.shift()
    if (next) next.resolve({ value: args, done: false })
    else values.push(args)
  }
  let onError = (error: unknown) => {
    let next = waiting.shift()
    if (next) next.reject(error)
    else failure = { error }
    close()
  }
  let onAbort = () => onError(abortError(signal))
  let close = () => {
    unlisten(emitter, type, onEvent)
    unlisten(emitter, 'error', onError)
    for (let event of closeEvents) unlisten(emitter, event, close)
    signal?.removeEventListener('abort', onAbort)
    finished = true
    for (let next of waiting.splice(0)) next.resolve({ value: undefined, done: true })
    return Promise.resolve({ value: undefined, done: true })
  }

  listen(emitter, type, onEvent)
  if (type !== 'error' && typeof emitter.on === 'function') emitter.on('error', onError)
  for (let event of closeEvents) listen(emitter, event, close)
  signal?.addEventListener('abort', onAbort, { once: true })

  return {
    next() {
      if (values.length > 0) return Promise.resolve({ value: values.shift(), done: false })
      if (failure) {
        let result = Promise.reject(failure.error)
        failure = null
        return result
      }
      if (finished) return Promise.resolve({ value: undefined, done: true })
      return new Promise((resolve, reject) => waiting.push({ resolve, reject }))
    },
    return: close,
    throw(error: unknown) {
      if (!(error instanceof Error)) throw argumentType('EventEmitter.AsyncIterator', 'an instance of Error', error)
      onError(error)
    },
    [Symbol.asyncIterator]() {
      return this
    },
  }
}

function addAbortListener(signal: any, listener: () => void) {
  if (signal === undefined) throw argumentType('signal', 'an instance of AbortSignal', signal)
  checkSignal(signal)
  checkFunction('listener', listener)
  if (signal.aborted) queueMicrotask(() => listener())
  else signal.addEventListener('abort', listener, { once: true })
  let result: any = {}
  let dispose = (Symbol as any).dispose
  if (dispose) result[dispose] = () => signal.removeEventListener('abort', listener)
  return result
}

Object.assign(EventEmitter, {
  addAbortListener,
  once,
  on,
  getEventListeners(emitter: any, type: string | symbol) {
    if (typeof emitter?.listeners === 'function') return emitter.listeners(type)
    throw argumentType('emitter', 'an instance of EventEmitter or EventTarget', emitter)
  },
  getMaxListeners(emitter: any) {
    if (typeof emitter?.getMaxListeners === 'function') return maxListeners(emitter)
    throw argumentType('emitter', 'an instance of EventEmitter or EventTarget', emitter)
  },
  setMaxListeners(n = defaultMaxListeners, ...emitters: any[]) {
    checkMaxListeners('setMaxListeners', n)
    if (emitters.length === 0) defaultMaxListeners = n
    for (let emitter of emitters) {
      if (typeof emitter?.setMaxListeners !== 'function') throw argumentType('eventTargets', 'an instance of EventEmitter or EventTarget', emitter)
      emitter.setMaxListeners(n)
    }
  },
  listenerCount: (emitter: any, type: string | symbol) =>
    typeof emitter.listenerCount === 'function' ? emitter.listenerCount(type) : listenersOf(emitter, type).length,
  EventEmitter,
  usingDomains: false,
  captureRejectionSymbol: captureRejection,
  errorMonitor,
  default: EventEmitter,
})
Object.defineProperties(EventEmitter, {
  captureRejections: {
    get: () => EventEmitter.prototype[kCapture],
    set(value: unknown) {
      if (typeof value !== 'boolean') throw argumentType('EventEmitter.captureRejections', 'of type boolean', value)
      EventEmitter.prototype[kCapture] = value
    },
    enumerable: true,
  },
  defaultMaxListeners: {
    get: () => defaultMaxListeners,
    set(value: number) {
      checkMaxListeners('defaultMaxListeners', value)
      defaultMaxListeners = value
    },
    enumerable: true,
  },
})

export default EventEmitter
