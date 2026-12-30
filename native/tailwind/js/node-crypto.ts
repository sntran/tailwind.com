// The module `crypto` of Node.js: the hashes, HMAC, the key derivation and
// the random values. The hashes are the ones of `@noble/hashes`. Ciphers,
// signatures and keys are not there.
import { blake2b, blake2s } from '@noble/hashes/blake2'
import { hkdf } from '@noble/hashes/hkdf'
import { hmac } from '@noble/hashes/hmac'
import { md5, ripemd160, sha1 } from '@noble/hashes/legacy'
import { pbkdf2 } from '@noble/hashes/pbkdf2'
import { scrypt } from '@noble/hashes/scrypt'
import { sha224, sha256, sha384, sha512, sha512_224, sha512_256 } from '@noble/hashes/sha2'
import { sha3_224, sha3_256, sha3_384, sha3_512, shake128, shake256 } from '@noble/hashes/sha3'
import { argumentType, checkFunction, checkInteger, nodeError, outOfRange, unavailable } from './node-errors'
import Stream from './node-stream'

declare function __host(op: string, text?: string): string | undefined

const { Transform } = Stream
const Buffer = (globalThis as any).Buffer

const HASHES: Record<string, any> = {
  blake2b512: blake2b,
  blake2s256: blake2s,
  md5,
  ripemd160,
  sha1,
  sha224,
  sha256,
  'sha3-224': sha3_224,
  'sha3-256': sha3_256,
  'sha3-384': sha3_384,
  'sha3-512': sha3_512,
  sha384,
  sha512,
  'sha512-224': sha512_224,
  'sha512-256': sha512_256,
  shake128,
  shake256,
}
// Other names of OpenSSL for the same functions.
const ALIASES: Record<string, string> = {
  ripemd: 'ripemd160',
  rmd160: 'ripemd160',
  'sha-1': 'sha1',
  'sha2-224': 'sha224',
  'sha2-256': 'sha256',
  'sha2-384': 'sha384',
  'sha2-512': 'sha512',
  'sha-224': 'sha224',
  'sha-256': 'sha256',
  'sha-384': 'sha384',
  'sha-512': 'sha512',
  'sha-512/224': 'sha512-224',
  'sha-512/256': 'sha512-256',
  'sha2-512/224': 'sha512-224',
  'sha2-512/256': 'sha512-256',
  'sha512/224': 'sha512-224',
  'sha512/256': 'sha512-256',
}

function findHash(name: string): any {
  let key = name.toLowerCase().replace(/^rsa-|withrsa(?:encryption)?$/, '')
  key = ALIASES[key] ?? key
  return Object.hasOwn(HASHES, key) ? HASHES[key] : undefined
}

// The hash for HMAC and for the key derivation.
function digestOf(name: unknown, argument = 'digest'): any {
  if (typeof name !== 'string') throw argumentType(argument, 'of type string', name)
  let hash = findHash(name)
  if (hash === undefined || hash === shake128 || hash === shake256) {
    throw nodeError(TypeError as any, 'ERR_CRYPTO_INVALID_DIGEST', `Invalid digest: ${name}`)
  }
  return hash
}

function view(value: any): Uint8Array {
  return value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
}

const DATA = 'of type string or an instance of Buffer, TypedArray, or DataView'
const KEY = 'of type string or an instance of ArrayBuffer, Buffer, TypedArray, or DataView'

function toBytes(name: string, value: unknown, encoding: unknown, expected: string): Uint8Array {
  if (typeof value === 'string') return Buffer.from(value, encoding === 'buffer' ? 'utf8' : encoding)
  if (ArrayBuffer.isView(value) || (value instanceof ArrayBuffer && expected !== DATA)) return view(value)
  throw argumentType(name, expected, value)
}

function output(bytes: Uint8Array, encoding: unknown): any {
  let buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  return encoding === undefined || encoding === null || encoding === 'buffer' ? buffer : buffer.toString(encoding)
}

const finalized = () => nodeError(Error, 'ERR_CRYPTO_HASH_FINALIZED', 'Digest already called')

// A hash is a stream too: the digest is its only output.
class Digest extends Transform {
  _state: any
  _done = false
  // The digest that the stream gave: `digest` gives it again.
  _result: Uint8Array | null = null

  constructor(state: any, options: any) {
    super(options)
    this._state = state
  }

  update(data: unknown, encoding?: unknown): this {
    if (this._done) throw finalized()
    this._state.update(toBytes('data', data, encoding, DATA))
    return this
  }

  _finish(encoding: unknown): any {
    this._done = true
    return output(this._result ?? this._state.digest(), encoding)
  }

  _transform(chunk: any, encoding: string, done: (error?: unknown) => void) {
    this._state.update(toBytes('data', chunk, encoding, DATA))
    done()
  }

  _flush(done: (error?: unknown) => void) {
    this._result = this._state.digest() as Uint8Array
    ;(this as any).push(output(this._result.slice(), undefined))
    done()
  }
}

class Hash extends Digest {
  digest(encoding?: unknown): any {
    if (this._done) throw finalized()
    return this._finish(encoding)
  }

  copy(options?: any): Hash {
    if (this._done) throw finalized()
    return new Hash(this._state.clone(), options)
  }
}

class Hmac extends Digest {
  digest(encoding?: unknown): any {
    // Node.js gives an empty result for the second call, and no error.
    if (this._done) return output(new Uint8Array(0), encoding)
    return this._finish(encoding)
  }
}

function createHash(algorithm: unknown, options?: any): Hash {
  if (typeof algorithm !== 'string') throw argumentType('algorithm', 'of type string', algorithm)
  let hash = findHash(algorithm)
  if (hash === undefined) throw new Error('Digest method not supported')
  let length = options?.outputLength
  if (length !== undefined) {
    checkInteger('options.outputLength', length, 0, 2 ** 32 - 1)
    if (hash === shake128 || hash === shake256) return new Hash(hash.create({ dkLen: length }), options)
    if (length !== hash.outputLen) {
      throw nodeError(Error, 'ERR_OSSL_EVP_NOT_XOF_OR_INVALID_LENGTH', 'error:030000B2:digital envelope routines::not XOF or invalid length')
    }
  }
  return new Hash(hash.create(), options)
}

function createHmac(algorithm: unknown, key: unknown, options?: any): Hmac {
  if (typeof algorithm !== 'string') throw argumentType('hmac', 'of type string', algorithm)
  let bytes = toBytes('key', key, options?.encoding, KEY)
  return new Hmac(hmac.create(digestOf(algorithm, 'hmac'), bytes), options)
}

function hash(algorithm: unknown, data: unknown, encoding: unknown = 'hex'): any {
  if (typeof algorithm !== 'string') throw argumentType('algorithm', 'of type string', algorithm)
  let found = findHash(algorithm)
  if (found === undefined) throw new Error('Digest method not supported')
  return output(found.create().update(toBytes('input', data, undefined, DATA)).digest(), encoding)
}

const MAX = 2 ** 31 - 1

// The random bytes come from the host.
function random(size: number): Uint8Array {
  return Buffer.from(JSON.parse(__host('random', String(size)) as string), 'base64')
}

function nextTick(fn: () => void) {
  ;(globalThis as any).process.nextTick(fn)
}

// Run `fn` now, or give its result to the callback.
function later(callback: unknown, fn: () => any): any {
  if (callback === undefined) return fn()
  checkFunction('callback', callback)
  nextTick(() => {
    let result
    try {
      result = fn()
    } catch (error) {
      ;(callback as Function)(error)
      return
    }
    ;(callback as Function)(null, result)
  })
}

function randomBytes(size: any, callback?: unknown): any {
  checkInteger('size', size, 0, MAX)
  return later(callback, () => random(size))
}

function fill(target: any, offset: any, size: any): any {
  if (!ArrayBuffer.isView(target) && !(target instanceof ArrayBuffer)) {
    throw argumentType('buf', 'an instance of ArrayBuffer or ArrayBufferView', target)
  }
  let unit = (target as any).BYTES_PER_ELEMENT ?? 1
  let bytes = view(target)
  let start = 0
  if (offset !== undefined) {
    checkInteger('offset', offset, 0, bytes.length / unit)
    start = offset * unit
  }
  let length = bytes.length - start
  if (size !== undefined) {
    checkInteger('size', size, 0, MAX)
    if (size * unit > length) throw outOfRange('size + offset', `<= ${bytes.length}`, size * unit + start)
    length = size * unit
  }
  bytes.set(random(length), start)
  return target
}

function randomFill(target: any, offset: any, size: any, callback?: any) {
  if (typeof offset === 'function') [callback, offset, size] = [offset, undefined, undefined]
  else if (typeof size === 'function') [callback, size] = [size, undefined]
  checkFunction('callback', callback)
  later(callback, () => fill(target, offset, size))
}

function randomInt(min: any, max?: any, callback?: any): any {
  if (max === undefined || typeof max === 'function') [callback, max, min] = [max, min, 0]
  if (!Number.isSafeInteger(min)) throw argumentType('min', 'a safe integer', min)
  if (!Number.isSafeInteger(max)) throw argumentType('max', 'a safe integer', max)
  if (max <= min) throw outOfRange('max', `greater than the value of "min" (${min})`, max)
  let span = max - min
  if (span > 2 ** 48 - 1) throw outOfRange('max - min', `<= ${2 ** 48 - 1}`, span)
  return later(callback, () => {
    // Each value must have the same probability.
    let limit = 2 ** 48 - (2 ** 48 % span)
    for (;;) {
      let bytes = random(6)
      let value = 0
      for (let byte of bytes) value = value * 256 + byte
      if (value < limit) return min + (value % span)
    }
  })
}

function randomUUID(): string {
  let bytes = random(16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  let hex = (bytes as any).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function domError(name: string, code: number, message: string): any {
  let error = nodeError(Error, '', message)
  error.name = name
  error.code = code
  return error
}

function getRandomValues<T>(target: T): T {
  if (!ArrayBuffer.isView(target) || target instanceof DataView || /Float/.test(target.constructor.name)) {
    throw domError('TypeMismatchError', 17, 'The data argument must be an integer-type TypedArray')
  }
  if (target.byteLength > 65536) throw domError('QuotaExceededError', 22, 'The requested length exceeds 65,536 bytes')
  view(target).set(random(target.byteLength))
  return target
}

function timingSafeEqual(a: any, b: any): boolean {
  for (let [name, value] of [
    ['buf1', a],
    ['buf2', b],
  ]) {
    if (!ArrayBuffer.isView(value) && !(value instanceof ArrayBuffer)) {
      throw nodeError(TypeError as any, 'ERR_INVALID_ARG_TYPE', `The "${name}" argument must be an instance of ArrayBuffer, Buffer, TypedArray, or DataView.`)
    }
  }
  let left = view(a)
  let right = view(b)
  if (left.length !== right.length) {
    throw nodeError(RangeError as any, 'ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH', 'Input buffers must have the same byte length')
  }
  let difference = 0
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i]
  return difference === 0
}

function pbkdf2Of(password: unknown, salt: unknown, iterations: any, keylen: any, digest: unknown): () => Uint8Array {
  if (typeof digest !== 'string') throw argumentType('digest', 'of type string', digest)
  let secret = toBytes('password', password, undefined, KEY)
  let bytes = toBytes('salt', salt, undefined, KEY)
  checkInteger('iterations', iterations, 1, MAX)
  checkInteger('keylen', keylen, 0, MAX)
  let found = digestOf(digest)
  return () => (keylen === 0 ? Buffer.alloc(0) : output(pbkdf2(found, secret, bytes, { c: iterations, dkLen: keylen }), undefined))
}

function hkdfOf(digest: unknown, key: unknown, salt: unknown, info: unknown, keylen: any): () => ArrayBuffer {
  if (typeof digest !== 'string') throw argumentType('digest', 'of type string', digest)
  let secret = toBytes('ikm', key, undefined, KEY)
  let bytes = toBytes('salt', salt, undefined, KEY)
  let context = toBytes('info', info, undefined, KEY)
  checkInteger('length', keylen, 0, MAX)
  let found = digestOf(digest)
  if (keylen > 255 * found.outputLen) throw nodeError(RangeError as any, 'ERR_CRYPTO_INVALID_KEYLEN', 'Invalid key length')
  return () => (keylen === 0 ? new ArrayBuffer(0) : hkdf(found, secret, bytes, context, keylen).slice().buffer)
}

function scryptOf(password: unknown, salt: unknown, keylen: any, options: any): () => Uint8Array {
  let secret = toBytes('password', password, undefined, KEY)
  let bytes = toBytes('salt', salt, undefined, KEY)
  checkInteger('keylen', keylen, 0, MAX)
  let N = options?.N ?? options?.cost ?? 16384
  let r = options?.r ?? options?.blockSize ?? 8
  let p = options?.p ?? options?.parallelization ?? 1
  let maxmem = options?.maxmem ?? 32 * 1024 * 1024
  let invalid = (reason = '') => nodeError(RangeError as any, 'ERR_CRYPTO_INVALID_SCRYPT_PARAMS', `Invalid scrypt params${reason}`)
  if (!Number.isInteger(N) || N < 2 || (N & (N - 1)) !== 0 || !(r >= 1) || !(p >= 1)) throw invalid()
  if (128 * r * (N + p + 2) > maxmem) throw invalid(': error:030000AC:digital envelope routines::memory limit exceeded')
  return () => (keylen === 0 ? Buffer.alloc(0) : output(scrypt(secret, bytes, { N, r, p, dkLen: keylen, maxmem: maxmem + 1024 }), undefined))
}

const NO_KEYS = 'this program has no ciphers, signatures and keys'

const subtle: Record<string, unknown> = {
  async digest(algorithm: any, data: any): Promise<ArrayBuffer> {
    let name = String(typeof algorithm === 'string' ? algorithm : algorithm?.name)
    if (!/^sha-(?:1|256|384|512)$/i.test(name)) throw domError('NotSupportedError', 9, 'Unrecognized algorithm name')
    return findHash(name).create().update(toBytes('data', data, undefined, KEY)).digest().slice().buffer
  },
}
for (let name of ['decrypt', 'deriveBits', 'deriveKey', 'encrypt', 'exportKey', 'generateKey', 'importKey', 'sign', 'unwrapKey', 'verify', 'wrapKey']) {
  subtle[name] = unavailable(`crypto.subtle.${name}`, NO_KEYS)
}

const webcrypto = { getRandomValues, randomUUID, subtle }

const crypto: Record<string, unknown> = {
  createHash,
  createHmac,
  Hash,
  Hmac,
  hash,
  getHashes: () => Object.keys(HASHES),
  getCiphers: () => [],
  getCurves: () => [],
  getFips: () => 0,
  randomBytes,
  pseudoRandomBytes: randomBytes,
  randomFill,
  randomFillSync: fill,
  randomInt,
  randomUUID,
  getRandomValues,
  timingSafeEqual,
  pbkdf2(password: unknown, salt: unknown, iterations: unknown, keylen: unknown, digest: unknown, callback: unknown) {
    if (typeof digest === 'function') [callback, digest] = [digest, undefined]
    let run = pbkdf2Of(password, salt, iterations, keylen, digest)
    checkFunction('callback', callback)
    later(callback, run)
  },
  pbkdf2Sync: (password: unknown, salt: unknown, iterations: unknown, keylen: unknown, digest: unknown) =>
    pbkdf2Of(password, salt, iterations, keylen, digest)(),
  hkdf(digest: unknown, key: unknown, salt: unknown, info: unknown, keylen: unknown, callback: unknown) {
    let run = hkdfOf(digest, key, salt, info, keylen)
    checkFunction('callback', callback)
    later(callback, run)
  },
  hkdfSync: (digest: unknown, key: unknown, salt: unknown, info: unknown, keylen: unknown) => hkdfOf(digest, key, salt, info, keylen)(),
  scrypt(password: unknown, salt: unknown, keylen: unknown, options: unknown, callback: unknown) {
    if (typeof options === 'function') [callback, options] = [options, undefined]
    let run = scryptOf(password, salt, keylen, options)
    checkFunction('callback', callback)
    later(callback, run)
  },
  scryptSync: (password: unknown, salt: unknown, keylen: unknown, options?: unknown) => scryptOf(password, salt, keylen, options)(),
  constants: {},
  webcrypto,
  subtle,
}
for (let name of (
  'Certificate Cipheriv Decipheriv DiffieHellman DiffieHellmanGroup ECDH KeyObject Sign Verify X509Certificate ' +
  'checkPrime checkPrimeSync createCipheriv createDecipheriv createDiffieHellman createDiffieHellmanGroup createECDH ' +
  'createPrivateKey createPublicKey createSecretKey createSign createVerify diffieHellman generateKey generateKeyPair ' +
  'generateKeyPairSync generateKeySync generatePrime generatePrimeSync getCipherInfo getDiffieHellman privateDecrypt ' +
  'privateEncrypt publicDecrypt publicEncrypt sign verify'
).split(' ')) {
  crypto[name] = unavailable(`crypto.${name}`, NO_KEYS)
}
crypto.default = crypto

export default crypto
