// The module `zlib` of Node.js: deflate, gzip and their inverses, with
// pako (zlib in JavaScript). Brotli and Zstandard are not there.
import crc32Table from 'pako/lib/zlib/crc32.js'
import { Deflate as Deflater } from 'pako/lib/deflate.js'
import { Inflate as Inflater } from 'pako/lib/inflate.js'
import { argumentType, checkFunction, nodeError, unavailable, util } from './node-errors'
import Stream from './node-stream'

const { Transform } = Stream
const Buffer = (globalThis as any).Buffer

const constants: Record<string, number> = {
  Z_NO_FLUSH: 0,
  Z_PARTIAL_FLUSH: 1,
  Z_SYNC_FLUSH: 2,
  Z_FULL_FLUSH: 3,
  Z_FINISH: 4,
  Z_BLOCK: 5,
  Z_OK: 0,
  Z_STREAM_END: 1,
  Z_NEED_DICT: 2,
  Z_ERRNO: -1,
  Z_STREAM_ERROR: -2,
  Z_DATA_ERROR: -3,
  Z_MEM_ERROR: -4,
  Z_BUF_ERROR: -5,
  Z_VERSION_ERROR: -6,
  Z_NO_COMPRESSION: 0,
  Z_BEST_SPEED: 1,
  Z_BEST_COMPRESSION: 9,
  Z_DEFAULT_COMPRESSION: -1,
  Z_FILTERED: 1,
  Z_HUFFMAN_ONLY: 2,
  Z_RLE: 3,
  Z_FIXED: 4,
  Z_DEFAULT_STRATEGY: 0,
  DEFLATE: 1,
  INFLATE: 2,
  GZIP: 3,
  GUNZIP: 4,
  DEFLATERAW: 5,
  INFLATERAW: 6,
  UNZIP: 7,
  Z_MIN_WINDOWBITS: 8,
  Z_MAX_WINDOWBITS: 15,
  Z_DEFAULT_WINDOWBITS: 15,
  Z_MIN_CHUNK: 64,
  Z_MAX_CHUNK: Infinity,
  Z_DEFAULT_CHUNK: 16384,
  Z_MIN_MEMLEVEL: 1,
  Z_MAX_MEMLEVEL: 9,
  Z_DEFAULT_MEMLEVEL: 8,
  Z_MIN_LEVEL: -1,
  Z_MAX_LEVEL: 9,
  Z_DEFAULT_LEVEL: -1,
}

const codes: Record<string, unknown> = {}
for (let name of ['Z_OK', 'Z_STREAM_END', 'Z_NEED_DICT', 'Z_ERRNO', 'Z_STREAM_ERROR', 'Z_DATA_ERROR', 'Z_MEM_ERROR', 'Z_BUF_ERROR', 'Z_VERSION_ERROR']) {
  codes[name] = constants[name]
  codes[constants[name]] = name
}

const BYTES = 'an instance of Buffer, TypedArray, DataView, or ArrayBuffer'

function toBytes(name: string, value: unknown, expected: string): Uint8Array {
  if (typeof value === 'string') return Buffer.from(value)
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  throw argumentType(name, expected, value)
}

// A number option in its range. The messages of `zlib` have another form
// than the ones of the other modules.
function range(options: any, key: string, min: number, max: number, fallback: number): number {
  let value = options[key]
  if (value === undefined || Number.isNaN(value)) return fallback
  if (typeof value !== 'number') throw argumentType(`options.${key}`, 'of type number', value)
  if (value < min || value > max || !Number.isFinite(value)) {
    let limits = max === Infinity ? `>= ${min}` : `>= ${min} and <= ${max}`
    throw nodeError(RangeError as any, 'ERR_OUT_OF_RANGE', `The value of "options.${key}" is out of range. It must be ${limits}. Received ${util.inspect(value)}`)
  }
  return value
}

type Mode = 'Deflate' | 'Gzip' | 'DeflateRaw' | 'Inflate' | 'Gunzip' | 'InflateRaw' | 'Unzip'

// One compression or decompression: `push` gives the output of the input.
class Engine {
  chunks: Uint8Array[] = []
  size = 0
  bytesWritten = 0
  flush: number
  finishFlush: number
  private limit: number
  private engine: any
  private dictionary: Uint8Array | undefined

  constructor(mode: Mode, options: any = {}) {
    options ??= {}
    let compress = mode === 'Deflate' || mode === 'Gzip' || mode === 'DeflateRaw'
    let chunkSize = range(options, 'chunkSize', 64, Infinity, 16384)
    // A decompression gives all the output that it has: pako does this only
    // for a flush.
    this.flush = range(options, 'flush', 0, 5, 0) || (compress ? 0 : 2)
    this.finishFlush = range(options, 'finishFlush', 0, 5, 4)
    this.limit = range(options, 'maxOutputLength', 1, 2 ** 53 - 1, 2 ** 53 - 1)
    // 0: the size in the header of the data.
    let fromHeader = options.windowBits === 0 && !compress && mode !== 'InflateRaw'
    let windowBits = fromHeader ? 15 : range(options, 'windowBits', mode === 'Gzip' ? 9 : 8, 15, 15)
    let level = range(options, 'level', -1, 9, -1)
    let memLevel = range(options, 'memLevel', 1, 9, 8)
    let strategy = range(options, 'strategy', 0, 4, 0)
    if (options.dictionary !== undefined) {
      if (typeof options.dictionary === 'string') throw argumentType('options.dictionary', BYTES, options.dictionary)
      this.dictionary = toBytes('options.dictionary', options.dictionary, BYTES)
    }
    // zlib does not permit a raw window of 256 bytes.
    if (mode === 'DeflateRaw' && windowBits === 8) windowBits = 9
    let bits = { Deflate: 0, Inflate: 0, Gzip: 16, Gunzip: 16, Unzip: 32, DeflateRaw: 0, InflateRaw: 0 }[mode] + windowBits
    let raw = mode === 'DeflateRaw' || mode === 'InflateRaw'
    let settings: any = { chunkSize, level, memLevel, strategy, windowBits: raw ? -windowBits : bits, raw, dictionary: this.dictionary }
    this.engine = compress ? new Deflater(settings) : new Inflater(settings)
    this.engine.onData = (chunk: Uint8Array) => {
      // pako uses its last output block again after a flush.
      this.chunks.push(chunk.slice())
      this.size += chunk.length
    }
    this.engine.onEnd = (status: number) => {
      this.engine.err = status
    }
  }

  push(bytes: Uint8Array, flush: number): Uint8Array[] {
    let engine = this.engine
    if (!engine.ended) {
      engine.push(bytes, flush)
      this.bytesWritten += bytes.length - engine.strm.avail_in
      if (engine.err !== 0) throw this.failure(engine.err)
      if (this.size > this.limit) {
        throw nodeError(RangeError as any, 'ERR_BUFFER_TOO_LARGE', `Cannot create a Buffer larger than ${this.limit} bytes`)
      }
    }
    return this.chunks.splice(0)
  }

  private failure(status: number): any {
    let message = this.engine.strm.msg || 'zlib error'
    if (status === constants.Z_BUF_ERROR) message = 'unexpected end of file'
    if (status === constants.Z_NEED_DICT) message = this.dictionary === undefined ? 'Missing dictionary' : 'Bad dictionary'
    let error = nodeError(Error, codes[status] as string, message)
    error.errno = status
    return error
  }
}

const FLUSH = Symbol('flush')

class ZlibBase extends Transform {
  _engine: Engine
  _closed = false

  constructor(mode: Mode, options: any) {
    let engine = new Engine(mode, options)
    super({ autoDestroy: true, ...options })
    this._engine = engine
  }

  get bytesWritten() {
    return this._engine.bytesWritten
  }

  _run(bytes: Uint8Array, flush: number, done: (error?: unknown) => void) {
    try {
      for (let chunk of this._engine.push(bytes, flush)) (this as any).push(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.length))
    } catch (error) {
      done(error)
      return
    }
    done()
  }

  _transform(chunk: any, _encoding: string, done: (error?: unknown) => void) {
    this._run(chunk, chunk[FLUSH] ?? this._engine.flush, done)
  }

  _flush(done: (error?: unknown) => void) {
    this._run(new Uint8Array(0), this._engine.finishFlush, done)
  }

  // Give the output of the input until now.
  flush(kind?: any, callback?: () => void) {
    if (typeof kind === 'function') [kind, callback] = [undefined, kind]
    let stream = this as any
    if (stream.writableFinished) {
      if (callback) (globalThis as any).process.nextTick(callback)
    } else if (stream.writableEnded) {
      if (callback) stream.once('end', callback)
    } else {
      let marker = Buffer.alloc(0)
      marker[FLUSH] = kind ?? constants.Z_FULL_FLUSH
      stream.write(marker, '', callback)
    }
  }

  close(callback?: () => void) {
    if (callback) Stream.finished(this, () => callback())
    ;(this as any).destroy()
  }
}

const zlib: Record<string, any> = { constants, codes }

function sync(mode: Mode, input: unknown, options: any): any {
  let bytes = toBytes('buffer', input, `of type string or ${BYTES}`)
  let engine = new Engine(mode, options)
  let buffer = Buffer.concat(engine.push(bytes, engine.finishFlush))
  return options?.info ? { buffer, engine } : buffer
}

for (let mode of ['Deflate', 'Inflate', 'Gzip', 'Gunzip', 'DeflateRaw', 'InflateRaw', 'Unzip'] as Mode[]) {
  let name = mode[0].toLowerCase() + mode.slice(1)
  let Class = {
    [mode]: class extends ZlibBase {
      constructor(options?: any) {
        super(mode, options)
      }
    },
  }[mode]
  zlib[mode] = Class
  zlib[`create${mode}`] = (options?: any) => new Class(options)
  zlib[`${name}Sync`] = (input: unknown, options?: any) => sync(mode, input, options)
  zlib[name] = (input: unknown, options: any, callback?: any) => {
    if (typeof options === 'function') [options, callback] = [undefined, options]
    checkFunction('callback', callback)
    let bytes = toBytes('buffer', input, `of type string or ${BYTES}`)
    // The options have no other error than the ones of `new Engine`.
    let engine = new Engine(mode, options)
    ;(globalThis as any).process.nextTick(() => {
      let result
      try {
        result = Buffer.concat(engine.push(bytes, engine.finishFlush))
      } catch (error) {
        callback(error)
        return
      }
      callback(null, options?.info ? { buffer: result, engine } : result)
    })
  }
}

zlib.crc32 = (data: unknown, value = 0): number => {
  if (typeof data !== 'string' && !ArrayBuffer.isView(data)) {
    throw argumentType('data', 'of type string or an instance of Buffer, TypedArray, or DataView', data)
  }
  let bytes = toBytes('data', data, '')
  return crc32Table(value, bytes, bytes.length, 0) >>> 0
}

for (let [method, format] of [
  ['brotli', 'Brotli'],
  ['zstd', 'Zstandard'],
]) {
  let Class = method === 'brotli' ? 'Brotli' : 'Zstd'
  for (let kind of ['Compress', 'Decompress']) {
    for (let name of [`${method}${kind}`, `${method}${kind}Sync`, `create${Class}${kind}`, `${Class}${kind}`]) {
      zlib[name] = unavailable(`zlib.${name}`, `this program has no ${format}`)
    }
  }
}
zlib.default = zlib

export default zlib
