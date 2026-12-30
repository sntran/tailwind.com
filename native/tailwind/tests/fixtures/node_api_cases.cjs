// The cases for the parts of Node.js that the program gives to the
// JavaScript of a plugin or config. Each case gives a value that JSON can
// hold. `tests/upstream/tools/gen-node-api.mjs` runs this file in Node.js
// and records the values (`node_api.json`), and `tests/node_api.rs` runs
// it in the engine of the program and compares.
//
// `dir` is a directory with these files: `text.txt`, `bytes.bin`,
// `sub/a.txt`, `sub/b.json`, `sub/deep/c.txt`.
const assert = require('node:assert')
const crypto = require('node:crypto')
const events = require('node:events')
const fs = require('node:fs')
const fsPromises = require('node:fs/promises')
const nodeModule = require('node:module')
const os = require('node:os')
const path = require('node:path')
const stream = require('node:stream')
const { StringDecoder } = require('node:string_decoder')
const url = require('node:url')
const util = require('node:util')
const zlib = require('node:zlib')

function error(fn) {
  try {
    fn()
  } catch (e) {
    return { name: e.name, code: e.code, message: e.message }
  }
  return 'no error'
}

async function rejection(fn) {
  try {
    await fn()
  } catch (e) {
    return { name: e.name, code: e.code, message: e.message }
  }
  return 'no error'
}

const cases = {
  // Buffer
  'Buffer.from utf8': () => Array.from(Buffer.from('héllo €𝄞')),
  'Buffer.from default encoding': () => Buffer.from('abc').toString(),
  'Buffer.from base64': () => Buffer.from('aGVsbG8gd29ybGQ=', 'base64').toString('utf8'),
  'Buffer.from base64 no padding and url alphabet': () => Array.from(Buffer.from('-_8', 'base64')),
  'Buffer.from base64 with spaces': () => Buffer.from('aGVs\nbG8=', 'base64').toString(),
  'Buffer.from hex': () => Array.from(Buffer.from('00ff7f80', 'hex')),
  'Buffer.from hex invalid tail': () => Array.from(Buffer.from('abzz12', 'hex')),
  'Buffer.from latin1': () => Array.from(Buffer.from('é€a', 'latin1')),
  'Buffer.from utf16le': () => Array.from(Buffer.from('aé', 'utf16le')),
  'Buffer.from array': () => Buffer.from([104, 105, 256 + 33]).toString(),
  'Buffer.from buffer is a copy': () => {
    let a = Buffer.from('ab')
    let b = Buffer.from(a)
    b[0] = 122
    return [a.toString(), b.toString()]
  },
  'Buffer.from ArrayBuffer': () => Buffer.from(new Uint8Array([1, 2, 3, 4]).buffer, 1, 2).toJSON(),
  'Buffer.from number throws': () => error(() => Buffer.from(5)),
  'Buffer.from unknown encoding': () => error(() => Buffer.from('a', 'nope')),
  'Buffer toString utf8': () => Buffer.from([0xe2, 0x82, 0xac, 0xf0, 0x9d, 0x84, 0x9e]).toString('utf8'),
  'Buffer toString utf8 invalid bytes': () => Buffer.from([0x61, 0xff, 0xe2, 0x82, 0x62, 0xc0, 0x80, 0xed, 0xa0, 0x80]).toString(),
  'Buffer toString base64': () => [Buffer.from('').toString('base64'), Buffer.from('a').toString('base64'), Buffer.from('ab').toString('base64'), Buffer.from('abc').toString('base64'), Buffer.from([251, 255]).toString('base64')],
  'Buffer toString base64url': () => Buffer.from([251, 255, 254]).toString('base64url'),
  'Buffer toString hex': () => Buffer.from('héllo').toString('hex'),
  'Buffer toString latin1 and ascii': () => [Buffer.from([0xe9, 0x41]).toString('latin1'), Buffer.from([0xe9, 0x41]).toString('ascii')],
  'Buffer toString range': () => Buffer.from('abcdef').toString('utf8', 1, 4),
  'Buffer.byteLength': () => [Buffer.byteLength('héllo €𝄞'), Buffer.byteLength('aGVsbG8=', 'base64'), Buffer.byteLength('abcd', 'hex'), Buffer.byteLength(new Uint8Array(7))],
  'Buffer.concat': () => Buffer.concat([Buffer.from('ab'), Buffer.from('cd'), new Uint8Array([101])]).toString(),
  'Buffer.concat with length': () => [Buffer.concat([Buffer.from('abc'), Buffer.from('def')], 4).toString(), Buffer.concat([Buffer.from('a')], 3).toJSON()],
  'Buffer.isBuffer': () => [Buffer.isBuffer(Buffer.from('a')), Buffer.isBuffer(new Uint8Array(1)), Buffer.isBuffer('a'), Buffer.from('a') instanceof Uint8Array],
  'Buffer.isEncoding': () => ['utf8', 'UTF-8', 'hex', 'base64', 'latin1', 'nope', 5].map((e) => Buffer.isEncoding(e)),
  'Buffer.alloc': () => [Buffer.alloc(3).toJSON(), Buffer.alloc(4, 'ab').toString(), Buffer.alloc(2, 1).toJSON()],
  'Buffer.compare and equals': () => [Buffer.compare(Buffer.from('a'), Buffer.from('b')), Buffer.from('a').equals(Buffer.from('a')), Buffer.from('ab').compare(Buffer.from('a'))],
  'Buffer slice shares memory': () => {
    let a = Buffer.from('abc')
    let b = a.subarray(1)
    b[0] = 120
    return [a.toString(), Buffer.isBuffer(b), Buffer.isBuffer(a.slice(0, 1))]
  },
  'Buffer indexOf and includes': () => [Buffer.from('hello').indexOf('l'), Buffer.from('hello').indexOf('lo'), Buffer.from('hello').includes('z'), Buffer.from('hello').indexOf(111)],
  'Buffer toJSON': () => JSON.stringify(Buffer.from('hi')),
  'Buffer write': () => {
    let a = Buffer.alloc(5)
    let n = a.write('héy', 1)
    return [n, a.toJSON()]
  },
  'buffer module': () => [require('buffer').Buffer === Buffer, require('node:buffer').Buffer === Buffer],
  'atob and btoa': () => [btoa('héllo'), atob('aOlsbG8='), error(() => btoa('€')).name, atob(' aGk= ')],

  // TextEncoder, TextDecoder
  'TextEncoder': () => [Array.from(new TextEncoder().encode('a€𝄞')), new TextEncoder().encoding, Array.from(new TextEncoder().encode())],
  'TextEncoder lone surrogate': () => Array.from(new TextEncoder().encode('a\ud800b')),
  'TextEncoder encodeInto': () => {
    let target = new Uint8Array(4)
    let result = new TextEncoder().encodeInto('a€€', target)
    return [result, Array.from(target)]
  },
  'TextDecoder': () => [new TextDecoder().decode(new Uint8Array([0xe2, 0x82, 0xac])), new TextDecoder().encoding, new TextDecoder('utf8').decode(), new TextDecoder().decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x61]))],
  'TextDecoder invalid bytes': () => new TextDecoder().decode(new Uint8Array([0x61, 0xff, 0xf0, 0x9d, 0x62])),
  'TextDecoder fatal': () => error(() => new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array([0xff]))).name,
  'TextDecoder ArrayBuffer and view': () => [new TextDecoder().decode(new Uint8Array([104, 105]).buffer), new TextDecoder().decode(new DataView(new Uint8Array([104, 105]).buffer, 1))],
  'TextDecoder utf-16le': () => new TextDecoder('utf-16le').decode(new Uint8Array([0x61, 0, 0xac, 0x20])),
  'TextDecoder unknown label': () => error(() => new TextDecoder('nope')).name,

  // URL
  'URL parts': () => {
    let u = new URL('https://user:pa%20ss@Example.COM:8443/a/b/../c%20d/?x=1&y=two#frag')
    return [u.href, u.protocol, u.username, u.password, u.host, u.hostname, u.port, u.pathname, u.search, u.hash, u.origin]
  },
  'URL default port': () => [new URL('https://example.com:443/').href, new URL('http://example.com:80').host, new URL('http://example.com:8080').port],
  'URL relative': () => ['../x', './y?z', '/abs', '?q', '#h', '//other.org/p', 'g/h', ''].map((r) => new URL(r, 'https://example.com/a/b/c?old#frag').href),
  'URL file': () => {
    let u = new URL('file:///home/user/my%20file.txt')
    return [u.href, u.pathname, u.host, u.origin, new URL('sub/x.js', 'file:///a/b/').href, new URL('file:///a/./b/../c').href]
  },
  'URL encoding': () => [new URL('https://example.com/a b/é?q=a b&é#h h').href, new URL('http://example.com/a\\b').pathname],
  'URL data and opaque': () => {
    let u = new URL('data:text/plain;base64,aGk=')
    return [u.protocol, u.pathname, u.href, u.origin, new URL('mailto:a@b.c').pathname]
  },
  'URL invalid': () => [error(() => new URL('not a url')), error(() => new URL('/relative')).code, error(() => new URL('http://')).code],
  'URL canParse and parse': () => [URL.canParse('https://a.b'), URL.canParse('nope'), URL.canParse('x', 'https://a.b/'), URL.parse('nope'), URL.parse('https://a.b/c').pathname],
  'URL toString and toJSON': () => [String(new URL('https://a.b/c')), JSON.stringify({ u: new URL('https://a.b/c') })],
  'URL searchParams is live': () => {
    let u = new URL('https://a.b/?x=1')
    u.searchParams.append('y', 'a b')
    u.searchParams.set('x', '2')
    return [u.search, u.href, u.searchParams.get('y')]
  },
  'URL setters': () => {
    let u = new URL('https://a.b/c?d#e')
    u.pathname = '/x y'
    u.search = 'q=1'
    u.hash = 'top'
    return u.href
  },
  'URLSearchParams from text': () => {
    let p = new URLSearchParams('?a=1&b=two+words&a=3&c=%C3%A9&d')
    return [p.get('a'), p.getAll('a'), p.get('b'), p.get('c'), p.get('d'), p.get('z'), p.has('b'), p.size, [...p.keys()]]
  },
  'URLSearchParams from object and pairs': () => [new URLSearchParams({ a: '1', b: 'x y' }).toString(), new URLSearchParams([['a', '1'], ['a', '2']]).toString(), new URLSearchParams().toString()],
  'URLSearchParams toString encoding': () => new URLSearchParams({ q: "a b&c=d/é~*'()!", 'k k': '+' }).toString(),
  'URLSearchParams change': () => {
    let p = new URLSearchParams('b=2&a=1&b=3')
    p.append('c', '4')
    p.delete('a')
    p.set('b', '9')
    p.sort()
    let seen = []
    p.forEach((value, name) => seen.push(`${name}:${value}`))
    return [p.toString(), seen, [...p], [...p.values()]]
  },
  'url.fileURLToPath': () => [url.fileURLToPath('file:///home/user/my%20file%C3%A9.txt'), url.fileURLToPath(new URL('file:///a/b')), url.fileURLToPath('file://localhost/a')],
  'url.fileURLToPath errors': () => [error(() => url.fileURLToPath('https://a.b/c')).code, error(() => url.fileURLToPath('file://host/a')).code, error(() => url.fileURLToPath('file:///a%2Fb')).code, error(() => url.fileURLToPath(5)).code],
  'url.pathToFileURL': () => [url.pathToFileURL('/home/user/my file é#?%.txt').href, url.pathToFileURL('/a/b/../c/').href, url.pathToFileURL('/').href],
  'url module has URL': () => [url.URL === URL, url.URLSearchParams === URLSearchParams],

  // Timers and jobs
  'setTimeout order': async () => {
    let seen = []
    await new Promise((resolve) => {
      setTimeout(() => seen.push('b 20'), 20)
      setTimeout(() => seen.push('a 10'), 10)
      setTimeout(() => seen.push('c 10'), 10)
      setTimeout(() => {
        seen.push('d 30')
        resolve()
      }, 30)
      queueMicrotask(() => seen.push('microtask'))
      Promise.resolve().then(() => seen.push('promise'))
      seen.push('sync')
    })
    return seen
  },
  'setTimeout arguments': () => new Promise((resolve) => setTimeout((a, b) => resolve([a, b]), 1, 'x', 'y')),
  'clearTimeout': async () => {
    let seen = []
    let timer = setTimeout(() => seen.push('cleared'), 5)
    clearTimeout(timer)
    clearTimeout(undefined)
    await new Promise((resolve) => setTimeout(resolve, 10))
    return seen
  },
  'nested timers': async () => {
    let seen = []
    await new Promise((resolve) => {
      setTimeout(() => {
        seen.push('outer')
        setTimeout(() => {
          seen.push('inner')
          resolve()
        }, 5)
      }, 5)
      setTimeout(() => seen.push('later'), 50)
    })
    return seen
  },
  'setImmediate': async () => {
    let seen = []
    await new Promise((resolve) => {
      setTimeout(() => {
        seen.push('timeout 50')
        resolve()
      }, 50)
      setImmediate((value) => seen.push(`immediate ${value}`), 'x')
      let cleared = setImmediate(() => seen.push('cleared'))
      clearImmediate(cleared)
    })
    return seen
  },
  'setInterval': () =>
    new Promise((resolve) => {
      let count = 0
      let timer = setInterval(() => {
        if (++count === 3) {
          clearInterval(timer)
          resolve(count)
        }
      }, 2)
    }),
  'timer object': () => {
    let timer = setTimeout(() => {}, 1)
    let result = [typeof timer, typeof timer.ref, typeof timer.unref, timer.unref() === timer, typeof timer[Symbol.toPrimitive]()]
    clearTimeout(timer)
    return result
  },
  'setTimeout needs a function': () => error(() => setTimeout('code', 1)).code,
  'timers/promises': async () => [await require('node:timers/promises').setTimeout(1, 'value'), typeof require('timers').setTimeout],
  'process.nextTick': () => new Promise((resolve) => process.nextTick((a) => resolve(a), 'tick')),

  // structuredClone
  'structuredClone data': () => {
    let source = { a: [1, { b: 2 }], d: new Date(5), r: /x/gi, m: new Map([[1, { deep: true }]]), s: new Set([1, 2]), n: null, u: undefined }
    let copy = structuredClone(source)
    return [copy.a, copy.a !== source.a, copy.d.getTime(), copy.d instanceof Date, String(copy.r), [...copy.m], [...copy.s], 'u' in copy, copy.m.get(1) !== source.m.get(1)]
  },
  'structuredClone cycle': () => {
    let a = { name: 'a' }
    a.self = a
    let copy = structuredClone(a)
    return [copy.self === copy, copy !== a]
  },
  'structuredClone bytes': () => {
    let copy = structuredClone(new Uint8Array([1, 2, 3]))
    let buffer = structuredClone(Buffer.from('ab'))
    return [copy instanceof Uint8Array, Array.from(copy), Buffer.isBuffer(buffer), Array.from(buffer)]
  },
  'structuredClone drops the prototype': () => {
    class Point {
      constructor() {
        this.x = 1
      }
    }
    let copy = structuredClone(new Point())
    return [copy.x, copy instanceof Point, Object.getPrototypeOf(copy) === Object.prototype]
  },
  'structuredClone error': () => {
    let copy = structuredClone(new TypeError('bad', { cause: 'why' }))
    return [copy instanceof TypeError, copy.message, copy.name, copy.cause]
  },
  'structuredClone function throws': () => {
    let e = error(() => structuredClone({ f() {} }))
    return [e.name, e.code]
  },

  // process
  'process.env': () => [process.env.NODE_API_TEST, process.env.NOT_SET_ANYWHERE, typeof process.env.HOME, 'NODE_API_TEST' in process.env],
  'process basics': () => [typeof process.cwd(), path.isAbsolute(process.cwd()), process.platform, Array.isArray(process.argv), process.argv.length >= 2, typeof process.versions, typeof process.versions.node, /^v\d+\.\d+\.\d+$/.test(process.version)],
  'process module': () => [require('process') === process, require('node:process') === process],

  // os
  'os': () => [os.EOL, os.platform(), os.homedir(), os.tmpdir(), os.type(), os.endianness()],

  // util
  'util.format': () => [
    util.format('%s:%s', 'a', 'b', 'c'),
    util.format('%d %i %f', '42.5', '42.5', '42.5'),
    util.format('%j', { a: [1] }),
    util.format('%s %s %s %s', 1, -0, 10n, null),
    util.format('%s', { a: 1 }),
    util.format('%s', new Error('boom')).split('\n')[0],
    util.format('100%% %s', 'done'),
    util.format('%s'),
    util.format('a', 'b', 1, { c: 2 }),
    util.format(1, 2, '3'),
    util.format('%O', { a: { b: { c: { d: 1 } } } }),
    util.format('%x', 1),
    util.format(),
  ],
  'util.inspect primitives': () => [1, -0, 'str', "it's", `"both' kinds`, true, null, undefined, 10n, Symbol('s'), 'line\nbreak'].map((v) => util.inspect(v)),
  'util.inspect objects': () => [
    util.inspect({}),
    util.inspect({ a: 1, 'b-c': 'x', 3: [1, 2] }),
    util.inspect([]),
    util.inspect([1, 'two', [3]]),
    util.inspect({ a: { b: { c: { d: 1 } } } }),
    util.inspect({ a: { b: { c: { d: 1 } } } }, { depth: 0 }),
    util.inspect({ a: { b: { c: { d: 1 } } } }, { depth: null }),
    util.inspect(new Map([['k', { v: 1 }]])),
    util.inspect(new Set([1, 'a'])),
    util.inspect(new Date(0)),
    util.inspect(/re/g),
    util.inspect(Object.create(null)),
    util.inspect([1, , 3, , ,]),
    util.inspect({ [Symbol('key')]: 1 }),
  ],
  'util.inspect functions and classes': () => {
    class Animal {
      constructor() {
        this.legs = 4
      }
    }
    class Dog extends Animal {}
    return [util.inspect(function named() {}), util.inspect(() => {}), util.inspect(class A {}), util.inspect(Dog), util.inspect(new Dog()), util.inspect(async () => {}), util.inspect({ f() {}, g: Math.max })]
  },
  'util.inspect long values': () => [
    util.inspect({ first: 'a long string value to fill the line', second: 'another long string value here', third: 3 }),
    util.inspect(Array.from({ length: 30 }, (_, i) => i * 3)),
    util.inspect(Array.from({ length: 8 }, (_, i) => `item-${i}`)),
    util.inspect(Array.from({ length: 120 }, (_, i) => i)).split('\n').pop(),
    util.inspect({ list: [{ a: 1, b: [1, 2, { c: 3 }] }, { a: 2 }], name: 'nested' }),
    util.inspect([['a', 1], ['b', 2]]),
  ],
  'util.inspect other': () => {
    let circular = { name: 'c' }
    circular.self = circular
    return [
      util.inspect(circular),
      util.inspect(Buffer.from('abc')),
      util.inspect(new Uint8Array([1, 2])),
      util.inspect({ get a() { return 1 }, set b(v) {} }),
      util.inspect({ [util.inspect.custom]: () => 'custom!' }),
      util.inspect(new Error('boom')).split('\n')[0],
      util.inspect({ a: 1 }, false, 0),
    ]
  },
  'util.promisify': async () => {
    let read = util.promisify((value, callback) => (value === 'bad' ? callback(new Error('failed')) : callback(null, value + '!')))
    return [await read('ok'), (await rejection(() => read('bad'))).message, error(() => util.promisify('x')).code]
  },
  'util.promisify fs.readFile': async ({ dir }) => (await util.promisify(fs.readFile)(path.join(dir, 'text.txt'), 'utf8')).length,
  'util.deprecate': () => {
    let fn = util.deprecate((a, b) => a + b, 'old function', 'DEP_TEST')
    return [fn(1, 2), fn(3, 4), typeof fn]
  },
  'util.types': () => [
    util.types.isPromise(Promise.resolve()), util.types.isPromise({ then() {} }), util.types.isRegExp(/a/), util.types.isDate(new Date()), util.types.isNativeError(new TypeError()),
    util.types.isMap(new Map()), util.types.isSet(new Set()), util.types.isTypedArray(new Uint8Array()), util.types.isTypedArray(Buffer.from('')), util.types.isUint8Array([]),
    util.types.isArrayBuffer(new ArrayBuffer(1)), util.types.isAsyncFunction(async () => {}), util.types.isAsyncFunction(() => {}), util.types.isGeneratorFunction(function* () {}),
    require('node:util/types').isDate(1),
  ],
  'util.inherits': () => {
    function Base() {}
    Base.prototype.hello = () => 'hello'
    function Child() {}
    util.inherits(Child, Base)
    return [new Child().hello(), Child.super_ === Base, new Child() instanceof Base]
  },
  'util.isDeepStrictEqual': () => [
    util.isDeepStrictEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), util.isDeepStrictEqual({ a: 1 }, { a: '1' }), util.isDeepStrictEqual([1, 2], [2, 1]),
    util.isDeepStrictEqual(new Map([[1, { a: 1 }]]), new Map([[1, { a: 1 }]])), util.isDeepStrictEqual(new Set([1, 2]), new Set([2, 1])), util.isDeepStrictEqual(NaN, NaN),
    util.isDeepStrictEqual(0, -0), util.isDeepStrictEqual({ a: undefined }, {}), util.isDeepStrictEqual(new Date(1), new Date(1)), util.isDeepStrictEqual([], {}),
  ],
  'util text encoders': () => [util.TextEncoder === TextEncoder, util.TextDecoder === TextDecoder],

  // assert
  'assert passes': () => {
    assert(true)
    assert.ok(1)
    assert.equal(1, '1')
    assert.strictEqual('a', 'a')
    assert.notStrictEqual(1, 2)
    assert.deepEqual({ a: 1 }, { a: '1' })
    assert.deepStrictEqual({ a: [1, 2] }, { a: [1, 2] })
    assert.notDeepStrictEqual({ a: 1 }, { a: 2 })
    assert.throws(() => {
      throw new TypeError('x')
    }, TypeError)
    assert.throws(() => {
      throw new Error('message here')
    }, /message/)
    assert.throws(() => {
      throw new Error('m')
    }, { message: 'm', name: 'Error' })
    assert.doesNotThrow(() => {})
    assert.match('abc', /b/)
    assert.strict.equal(1, 1)
    return 'done'
  },
  'assert failures': () => {
    let fail = (fn) => {
      try {
        fn()
      } catch (e) {
        return [e.name, e.code, e.operator, e instanceof assert.AssertionError, e instanceof Error, e.generatedMessage]
      }
      return 'no error'
    }
    return [
      fail(() => assert(false)), fail(() => assert.ok(0)), fail(() => assert.equal(1, 2)), fail(() => assert.strictEqual(1, '1')), fail(() => assert.notStrictEqual(1, 1)),
      fail(() => assert.deepStrictEqual({ a: 1 }, { a: '1' })), fail(() => assert.deepEqual([1], [2])), fail(() => assert.throws(() => {})), fail(() => assert.doesNotThrow(() => { throw new Error('x') })),
      fail(() => assert.match('abc', /z/)), fail(() => assert.fail()), fail(() => assert.strict.equal(1, '1')),
    ]
  },
  'assert messages': () => [
    error(() => assert(false, 'my message')).message,
    error(() => assert.throws(() => {}, 'no exception')).message,
    error(() => assert.fail('failed here')).message,
    error(() => assert.fail()).message,
    error(() => assert.ok(false, new RangeError('own error'))).name,
    error(() => assert.strictEqual(1, 2)).message,
    error(() => assert.throws(() => {})).message,
  ],
  'assert error fields': () => {
    try {
      assert.strictEqual('actual value', 'expected value')
    } catch (e) {
      return [e.actual, e.expected, e.operator]
    }
  },
  'assert.rejects': async () => {
    await assert.rejects(Promise.reject(new TypeError('x')), TypeError)
    return (await rejection(() => assert.rejects(Promise.resolve(1)))).code
  },

  // fs
  'fs.readFileSync text': ({ dir }) => [fs.readFileSync(path.join(dir, 'text.txt'), 'utf8'), fs.readFileSync(path.join(dir, 'text.txt'), { encoding: 'utf-8' }).length],
  'fs.readFileSync Buffer': ({ dir }) => {
    let data = fs.readFileSync(path.join(dir, 'text.txt'))
    return [Buffer.isBuffer(data), data.length, data.toString(), data.toString('base64'), String(data).length]
  },
  'fs.readFileSync bytes': ({ dir }) => {
    let data = fs.readFileSync(path.join(dir, 'bytes.bin'))
    return [Array.from(data), data.toString('hex'), fs.readFileSync(path.join(dir, 'bytes.bin'), 'latin1').length, fs.readFileSync(path.join(dir, 'bytes.bin'), 'utf8').length, fs.readFileSync(path.join(dir, 'bytes.bin'), 'base64')]
  },
  'fs.readFileSync URL and Buffer path': ({ dir }) => [fs.readFileSync(url.pathToFileURL(path.join(dir, 'sub/a.txt')), 'utf8'), fs.readFileSync(Buffer.from(path.join(dir, 'sub/a.txt')), 'utf8')],
  'fs.readFileSync errors': ({ dir }) => [error(() => fs.readFileSync(path.join(dir, 'missing.txt'))), error(() => fs.readFileSync(dir)), error(() => fs.readFileSync({})).code],
  'fs.readdirSync': ({ dir }) => [fs.readdirSync(dir), fs.readdirSync(path.join(dir, 'sub')), fs.readdirSync(dir + '/')],
  'fs.readdirSync withFileTypes': ({ dir }) => fs.readdirSync(dir, { withFileTypes: true }).map((entry) => [entry.name, entry.isFile(), entry.isDirectory(), entry.isSymbolicLink(), entry.parentPath === dir]),
  'fs.readdirSync recursive': ({ dir }) => fs.readdirSync(dir, { recursive: true }).sort(),
  'fs.readdirSync errors': ({ dir }) => [error(() => fs.readdirSync(path.join(dir, 'missing'))), error(() => fs.readdirSync(path.join(dir, 'text.txt')))],
  'fs.existsSync': ({ dir }) => [fs.existsSync(dir), fs.existsSync(path.join(dir, 'text.txt')), fs.existsSync(path.join(dir, 'missing')), fs.existsSync(), fs.existsSync(5)],
  'fs.statSync': ({ dir }) => {
    let file = fs.statSync(path.join(dir, 'text.txt'))
    let directory = fs.statSync(path.join(dir, 'sub'))
    return [file.isFile(), file.isDirectory(), file.isSymbolicLink(), file.size, file.mtime instanceof Date, typeof file.mtimeMs, directory.isFile(), directory.isDirectory(), file instanceof fs.Stats]
  },
  'fs.statSync errors': ({ dir }) => [error(() => fs.statSync(path.join(dir, 'missing'))), fs.statSync(path.join(dir, 'missing'), { throwIfNoEntry: false })],
  'fs.lstatSync': ({ dir }) => {
    let file = fs.lstatSync(path.join(dir, 'text.txt'))
    return [file.isFile(), file.isSymbolicLink(), error(() => fs.lstatSync(path.join(dir, 'missing')))]
  },
  'fs.realpathSync': ({ dir }) => [fs.realpathSync(path.join(dir, 'sub/../text.txt')) === path.join(fs.realpathSync(dir), 'text.txt'), error(() => fs.realpathSync(path.join(dir, 'missing'))), typeof fs.realpathSync.native],
  'fs.accessSync': ({ dir }) => [fs.accessSync(path.join(dir, 'text.txt')), fs.accessSync(dir, fs.constants.R_OK), error(() => fs.accessSync(path.join(dir, 'missing'))), [fs.constants.F_OK, fs.constants.R_OK, fs.constants.W_OK, fs.constants.X_OK]],
  'fs.promises': async ({ dir }) => [
    await fs.promises.readFile(path.join(dir, 'text.txt'), 'utf8'),
    Buffer.isBuffer(await fs.promises.readFile(path.join(dir, 'text.txt'))),
    await fs.promises.readdir(path.join(dir, 'sub')),
    (await fs.promises.stat(dir)).isDirectory(),
    (await fs.promises.lstat(path.join(dir, 'text.txt'))).isFile(),
    await fs.promises.access(dir),
    (await fs.promises.realpath(dir)) === fs.realpathSync(dir),
    await rejection(() => fs.promises.readFile(path.join(dir, 'missing'))),
    fs.promises.readFile(path.join(dir, 'text.txt')) instanceof Promise,
    fsPromises === fs.promises,
    require('fs/promises') === fs.promises,
  ],
  'fs callbacks': ({ dir }) =>
    new Promise((resolve) => {
      let seen = ['before']
      fs.readFile(path.join(dir, 'sub/a.txt'), 'utf8', (error, text) => {
        seen.push(error, text)
        fs.stat(path.join(dir, 'missing'), (error) => {
          seen.push(error.code)
          resolve(seen)
        })
      })
      seen.push('after')
    }),
  'fs.readFileSync JSON': ({ dir }) => JSON.parse(fs.readFileSync(path.join(dir, 'sub/b.json'))),

  // module
  'module.createRequire': ({ dir }) => {
    let fromPath = nodeModule.createRequire(path.join(dir, 'anything.js'))
    let fromUrl = nodeModule.createRequire(url.pathToFileURL(path.join(dir, 'sub/x.js')))
    let fromText = nodeModule.createRequire(url.pathToFileURL(path.join(dir, 'x.js')).href)
    return [fromPath('./sub/b.json'), fromUrl('./b.json'), fromText('./sub/b.json').list, typeof fromPath.resolve, fromPath.resolve('./sub/b.json') === path.join(dir, 'sub/b.json'), fromPath('node:path') === path]
  },
  'module.createRequire errors': ({ dir }) => [error(() => nodeModule.createRequire('relative/path.js')).code, error(() => nodeModule.createRequire(path.join(dir, 'x.js'))('./missing')).code, error(() => nodeModule.createRequire(path.join(dir, 'x.js')).resolve('./missing')).code],
  'module.isBuiltin': () => ['fs', 'node:fs', 'path', 'url', 'os', 'util', 'assert', 'module', 'buffer', 'crypto', 'events', 'stream', 'node:stream/promises', 'zlib', 'string_decoder', 'fs/promises', 'not-a-module', './fs'].map((name) => nodeModule.isBuiltin(name)),
  'require.resolve': ({ dir }) => [require.resolve('node:fs'), require.resolve('path'), typeof require.resolve, error(() => require.resolve('./not-there-at-all')).code],
  'require of the modules': () => ['assert', 'buffer', 'fs', 'fs/promises', 'module', 'os', 'path', 'process', 'timers', 'url', 'util', 'node:assert/strict', 'node:timers/promises', 'node:util/types'].map((name) => typeof require(name)),
  'require of a missing module': () => {
    let e = error(() => require('this-package-is-not-there'))
    return [e.code, e.message.split('\n')[0]]
  },
  // Buffer: numbers
  'Buffer read numbers': () => {
    let b = Buffer.from('0102030405060708fffefdfcfbfaf9f8', 'hex')
    return [
      b.readUInt8(8), b.readInt8(8), b.readUInt16LE(0), b.readUInt16BE(8), b.readInt16LE(8), b.readInt16BE(8),
      b.readUInt32LE(8), b.readUInt32BE(0), b.readInt32LE(8), b.readInt32BE(8), b.readUint32BE(4),
      String(b.readBigUInt64LE(8)), String(b.readBigInt64BE(8)), b.readFloatBE(0), b.readDoubleLE(0),
      b.readUIntBE(1, 3), b.readUIntLE(1, 6), b.readIntBE(8, 3), b.readIntLE(8, 6),
    ]
  },
  'Buffer write numbers': () => {
    let b = Buffer.alloc(50)
    let ends = [
      b.writeUInt8(255, 0), b.writeInt8(-1, 1), b.writeUInt16LE(513, 2), b.writeUInt16BE(513, 4), b.writeInt32LE(-2, 6), b.writeUInt32BE(0xdeadbeef, 10),
      b.writeBigUInt64LE(1n, 14), b.writeBigInt64BE(-2n, 22), b.writeFloatLE(1.5, 30), b.writeDoubleBE(-0.1, 34), b.writeUIntBE(0x123456, 42, 3), b.writeIntLE(-3, 45, 5),
    ]
    return [ends, b.toString('hex')]
  },
  'Buffer number errors': () => [
    error(() => Buffer.alloc(4).readUInt32LE(1)),
    error(() => Buffer.alloc(2).readUInt32LE(0)),
    error(() => Buffer.alloc(4).readUInt8(1.5)),
    error(() => Buffer.alloc(4).writeUInt8(256)),
    error(() => Buffer.alloc(4).writeInt16BE(-40000)),
    error(() => Buffer.alloc(4).readUInt8('1')),
  ],

  // events
  'events exports': () => [events === events.EventEmitter, events.once.name, typeof events.on, events.defaultMaxListeners, events.usingDomains, String(events.errorMonitor), String(events.captureRejectionSymbol)],
  'EventEmitter emit': () => {
    let e = new events()
    let seen = []
    e.on('a', function (...args) { seen.push([this === e, ...args]) })
    e.prependListener('a', () => seen.push('first'))
    e.once('a', (x) => seen.push(['once', x]))
    return [e.emit('a', 1, 2), e.emit('a', 3), e.emit('b'), seen]
  },
  'EventEmitter changes in emit': () => {
    let e = new events()
    let seen = []
    let b = () => seen.push('b')
    e.on('x', () => { seen.push('a'); e.off('x', b); e.on('x', () => seen.push('c')) })
    e.on('x', b)
    e.emit('x')
    e.emit('x')
    return seen
  },
  'EventEmitter listeners': () => {
    let e = new events()
    let f = () => {}
    let g = () => {}
    let s = Symbol('s')
    e.on('a', f).on('a', g).once('a', f).on(s, g)
    let raw = e.rawListeners('a')
    return [e.listenerCount('a'), e.listenerCount('a', f), e.listeners('a').map((l) => l === f), raw[2] === f, raw[2].listener === f, e.eventNames().map(String), events.listenerCount(e, 'a'), events.getEventListeners(e, 'a').length]
  },
  'EventEmitter newListener and removeListener': () => {
    let e = new events()
    let seen = []
    e.on('newListener', (type, l) => seen.push(['new', type, l.name]))
    e.on('removeListener', (type, l) => seen.push(['remove', type, l.name]))
    function f() {}
    function g() {}
    e.on('a', f)
    e.once('a', g)
    e.emit('a')
    e.removeAllListeners('a')
    e.removeAllListeners()
    return [seen, e.eventNames()]
  },
  'EventEmitter errors': () => {
    let e = new events()
    let seen = []
    let monitored = new events()
    monitored.on(events.errorMonitor, (x) => seen.push(x.message))
    return [error(() => e.emit('error', new TypeError('bad'))), error(() => e.emit('error', { a: 1 })), error(() => e.emit('error')), error(() => monitored.emit('error', new Error('seen'))), seen, error(() => e.on('a', 5)), error(() => e.on('a')), error(() => e.setMaxListeners(-1)), error(() => e.setMaxListeners('a'))]
  },
  'EventEmitter old style': () => {
    function Old() { events.call(this) }
    util.inherits(Old, events)
    let o = new Old()
    let n = 0
    o.on('x', () => n++)
    o.emit('x')
    return [n, o instanceof events, Object.keys(o)]
  },
  'EventEmitter max listeners': () => {
    let e = new events()
    e.setMaxListeners(3)
    events.setMaxListeners(5, e)
    return [new events().getMaxListeners(), e.getMaxListeners(), events.getMaxListeners(e)]
  },
  'events.once': async () => {
    let e = new events()
    setTimeout(() => e.emit('a', 1, 2), 1)
    let first = await events.once(e, 'a')
    setTimeout(() => e.emit('error', new Error('no')), 1)
    return [first, await rejection(() => events.once(e, 'a')), e.eventNames()]
  },
  'events.on': async () => {
    let e = new events()
    setTimeout(() => { e.emit('a', 1); e.emit('a', 2, 3); e.emit('end') }, 1)
    let seen = []
    for await (let args of events.on(e, 'a', { close: ['end'] })) seen.push(args)
    return seen
  },
  'events captureRejections': async () => {
    let e = new events({ captureRejections: true })
    e.on('a', async () => { throw new Error('late') })
    let failure = new Promise((resolve) => e.on('error', (x) => resolve(x.message)))
    e.emit('a')
    return failure
  },

  // string_decoder
  'StringDecoder': () => {
    let d = new StringDecoder('utf8')
    let text = [0xe2, 0x82, 0xac, 0xf0, 0x9d, 0x84, 0x9e, 0x61].map((byte) => d.write(Buffer.from([byte])))
    let b = new StringDecoder('base64')
    return [text, d.end(Buffer.from([0xe2, 0x82])), b.write(Buffer.from('ab')), b.end(Buffer.from('c')), new StringDecoder('utf16le').write(Buffer.from([0x61, 0, 0x62]))]
  },

  // stream
  'stream exports': () => [stream === stream.Stream, typeof stream.Readable, typeof stream.promises.pipeline, stream.getDefaultHighWaterMark(false), stream.getDefaultHighWaterMark(true), require('stream/promises') === stream.promises, new stream.Readable() instanceof events],
  'Readable events': async () => {
    let r = new stream.Readable({ read() {} })
    let seen = []
    for (let name of ['data', 'end', 'close', 'pause', 'resume']) r.on(name, (x) => seen.push([name, x === undefined ? null : String(x)]))
    r.push('ab')
    r.push(Buffer.from('cd'))
    r.push(null)
    await events.once(r, 'close')
    return [seen, r.readableEnded, r.destroyed]
  },
  'Readable for await': async () => {
    let seen = []
    for await (let chunk of stream.Readable.from(['a', 'b', 3])) seen.push(chunk)
    let r = new stream.Readable({ encoding: 'utf8', read() {} })
    r.push(Buffer.from([0xe2, 0x82]))
    r.push(Buffer.from([0xac]))
    r.push(null)
    let text = ''
    for await (let chunk of r) text += chunk
    return [seen, text]
  },
  'Readable read and unshift': async () => {
    let r = new stream.Readable({ read() {} })
    r.push('abcdef')
    r.push(null)
    await events.once(r, 'readable')
    let first = r.read(2).toString()
    r.unshift(Buffer.from('X'))
    return [first, r.read(3).toString(), r.readableLength, r.read().toString(), r.read()]
  },
  'Readable operators': async () => [
    await stream.Readable.from([1, 2, 3, 4]).filter((x) => x % 2 === 0).map((x) => x * 10).toArray(),
    await stream.Readable.from([1, 2, 3]).reduce((a, b) => a + b, 0),
    await stream.Readable.from([1, 2, 3]).take(2).toArray(),
    await stream.Readable.from([1, 2]).some((x) => x > 1),
  ],
  'Writable': async () => {
    let seen = []
    let w = new stream.Writable({ decodeStrings: false, highWaterMark: 3, write(chunk, encoding, done) { seen.push([String(chunk), encoding]); setImmediate(done) }, final(done) { seen.push('final'); done() } })
    let results = [w.write('ab'), w.write('cd', 'latin1')]
    w.on('drain', () => seen.push('drain'))
    await events.once(w, 'drain')
    w.end('e')
    await events.once(w, 'finish')
    return [results, seen, w.writableFinished]
  },
  'Writable cork and writev': async () => {
    let seen = []
    let w = new stream.Writable({ writev(chunks, done) { seen.push(chunks.map((c) => c.chunk.toString())); done() } })
    w.cork()
    w.write('a')
    w.write('b')
    w.uncork()
    w.end()
    await events.once(w, 'finish')
    return seen
  },
  'Writable errors': async () => {
    let w = new stream.Writable({ write(c, e, done) { done(new Error('no space')) } })
    let failure = rejection(() => events.once(w, 'finish'))
    w.write('a')
    let first = await failure
    let ended = new stream.Writable({ write(c, e, done) { done() } })
    ended.end()
    let after = new Promise((resolve) => ended.on('error', (e) => resolve([e.code, e.message])))
    ended.write('x')
    return [first, w.destroyed, await after, error(() => new stream.Writable({ write() {} }).write(5)), error(() => new stream.Writable({ write() {} }).write(null))]
  },
  'Transform and pipeline': async () => {
    let upper = new stream.Transform({ transform(chunk, encoding, done) { done(null, chunk.toString().toUpperCase()) }, flush(done) { this.push('!'); done() } })
    let out = []
    await stream.promises.pipeline(stream.Readable.from(['a', 'b']), upper, async function* (source) { for await (let chunk of source) yield `<${chunk}>` }, new stream.Writable({ write(c, e, done) { out.push(String(c)); done() } }))
    let failed = await rejection(() => stream.promises.pipeline(stream.Readable.from(['a']), new stream.Transform({ transform(c, e, done) { done(new RangeError('stop')) } }), new stream.PassThrough()))
    return [out, failed]
  },
  'stream pipe and callbacks': async () => {
    let p = new stream.PassThrough()
    stream.Readable.from([Buffer.from('x'), Buffer.from('y')]).pipe(p)
    let result = await new Promise((resolve) => stream.pipeline(p, async (source) => { let t = ''; for await (let c of source) t += c; return t }, (e, value) => resolve([e ?? null, value])))
    let early = await new Promise((resolve) => { let r = new stream.Readable({ read() {} }); stream.finished(r, (e) => resolve([e.code, e.message])); r.destroy() })
    return [result, early]
  },
  'Duplex': async () => {
    let [a, b] = stream.duplexPair()
    a.end('ping')
    b.end('pong')
    let seen = []
    for await (let c of b) seen.push(String(c))
    for await (let c of a) seen.push(String(c))
    let d = stream.Duplex.from(async function* (source) { for await (let c of source) yield String(c) + '.' })
    d.end('q')
    for await (let c of d) seen.push(String(c))
    return seen
  },
  'Writable and Readable with other views': async () => {
    let seen = []
    let w = new stream.Writable({ write(chunk, encoding, done) { seen.push([Buffer.isBuffer(chunk), chunk.length, encoding]); done() } })
    w.write(new Uint16Array([1, 2]))
    w.end(new DataView(new ArrayBuffer(3)))
    await events.once(w, 'finish')
    let r = new stream.Readable({ read() {} })
    let failure = new Promise((resolve) => r.on('error', (e) => resolve(e.message)))
    r.push(5)
    return [seen, await failure]
  },
  'stream old style': async () => {
    function Count() { stream.Readable.call(this, { objectMode: true }); this.n = 0 }
    util.inherits(Count, stream.Readable)
    Count.prototype._read = function () { this.push(this.n < 3 ? this.n++ : null) }
    let seen = []
    for await (let x of new Count()) seen.push(x)
    return seen
  },

  // fs.createReadStream
  'fs.createReadStream': async ({ dir }) => {
    let text = ''
    for await (let chunk of fs.createReadStream(path.join(dir, 'text.txt'), 'utf8')) text += chunk
    let part = []
    for await (let chunk of fs.createReadStream(path.join(dir, 'text.txt'), { start: 2, end: 8, highWaterMark: 3 })) part.push(chunk.toString('hex'))
    return [text, part, await rejection(async () => { for await (let _ of fs.createReadStream(path.join(dir, 'nope.txt'))); })]
  },
  'fs.createReadStream to a hash': async ({ dir }) => {
    let hash = crypto.createHash('sha256')
    await stream.promises.pipeline(fs.createReadStream(path.join(dir, 'bytes.bin')), hash)
    return hash.digest('hex')
  },

  // crypto
  'crypto hashes': () => Object.fromEntries(
    ['md5', 'sha1', 'sha224', 'sha256', 'sha384', 'sha512', 'sha512-224', 'sha512-256', 'sha3-224', 'sha3-256', 'sha3-384', 'sha3-512', 'ripemd160', 'blake2b512', 'blake2s256', 'shake128', 'shake256', 'SHA256', 'RSA-SHA1', 'RSA-SHA512/256', 'sha-512/256', 'sha256WithRSAEncryption', 'rmd160']
      .map((name) => [name, ['', 'héllo €𝄞', 'a'.repeat(1000)].map((text) => crypto.createHash(name).update(text).digest('hex'))]),
  ),
  'crypto.createHash update and digest': () => {
    let h = crypto.createHash('sha1').update('a').update(Buffer.from('b')).update('63', 'hex').update(new Uint16Array([25701])).update(new DataView(new ArrayBuffer(1)))
    let copy = h.copy()
    return [h.digest('base64'), copy.update('x').digest('base64url'), Buffer.isBuffer(crypto.createHash('md5').digest()), crypto.createHash('md5').digest('latin1').length, crypto.createHash('md5').update('a').digest().readUInt32BE(0)]
  },
  'crypto.createHash options and errors': () => [
    crypto.createHash('shake128', { outputLength: 5 }).update('a').digest('hex'),
    error(() => crypto.createHash('nope')),
    error(() => crypto.createHash()),
    error(() => crypto.createHash('md5').update(5)),
    error(() => crypto.createHash('md5').update()),
    error(() => { let h = crypto.createHash('md5'); h.digest(); h.digest() }),
    error(() => { let h = crypto.createHash('md5'); h.digest(); h.update('a') }),
    error(() => crypto.createHash('sha256', { outputLength: 5 }).digest()),
  ],
  'crypto.createHash as a stream': async () => {
    let h = crypto.createHash('md5')
    h.setEncoding('hex')
    h.write('a')
    h.end('b')
    let text = ''
    for await (let c of h) text += c
    return text
  },
  'crypto.createHmac': () => [
    ...['md5', 'sha1', 'sha256', 'sha512', 'sha3-256'].map((name) => crypto.createHmac(name, 'key').update('data').digest('hex')),
    crypto.createHmac('sha256', 'k'.repeat(200)).update('a').update('b').digest('base64'),
    crypto.createHmac('sha256', Buffer.alloc(0)).digest('hex'),
    (() => { let h = crypto.createHmac('md5', 'k'); h.digest(); return h.digest('hex') })(),
    error(() => crypto.createHmac('nope', 'k')),
  ],
  'crypto.hash': () => [crypto.hash('sha1', 'abc'), crypto.hash('md5', Buffer.from('abc'), 'base64'), Buffer.isBuffer(crypto.hash('md5', 'a', 'buffer'))],
  'crypto random': () => {
    let a = crypto.randomBytes(16)
    let b = crypto.randomBytes(16)
    let filled = crypto.randomFillSync(Buffer.alloc(8), 4)
    let numbers = Array.from({ length: 200 }, () => crypto.randomInt(3, 7))
    let values = crypto.getRandomValues(new Uint32Array(4))
    return [
      Buffer.isBuffer(a), a.length, a.equals(b), crypto.randomBytes(0).length, crypto.randomBytes(1001).length,
      filled.subarray(0, 4).toString('hex'), filled.length,
      [...new Set(numbers)].sort(), crypto.randomInt(1),
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(crypto.randomUUID()), crypto.randomUUID() === crypto.randomUUID(),
      values.length, new Set(values).size > 1, typeof globalThis.crypto.randomUUID(), globalThis.crypto.getRandomValues(new Uint8Array(3)).length,
    ]
  },
  'crypto random with a callback': async () => [
    (await util.promisify(crypto.randomBytes)(5)).length,
    (await util.promisify(crypto.randomInt)(0, 1)),
    (await new Promise((resolve) => crypto.randomFill(new Uint8Array(3), (e, x) => resolve(x)))).length,
  ],
  'crypto random errors': () => [
    error(() => crypto.randomBytes(-1)), error(() => crypto.randomBytes('a')), error(() => crypto.randomBytes()), error(() => crypto.randomInt(5, 1)), error(() => crypto.randomInt(1.5)), error(() => crypto.randomFillSync('a')),
    error(() => crypto.getRandomValues([])).name, error(() => crypto.getRandomValues(new Uint8Array(65537))).message,
  ],
  'crypto.timingSafeEqual': () => [crypto.timingSafeEqual(Buffer.from('ab'), Buffer.from('ab')), crypto.timingSafeEqual(Buffer.from('ab'), new Uint8Array(2)), error(() => crypto.timingSafeEqual(Buffer.alloc(1), Buffer.alloc(2))), error(() => crypto.timingSafeEqual('a', 'b'))],
  'crypto key derivation': async () => [
    crypto.pbkdf2Sync('password', 'salt', 100, 40, 'sha256').toString('hex'),
    crypto.pbkdf2Sync(Buffer.from('p'), Buffer.from('s'), 1, 20, 'sha1').toString('hex'),
    (await util.promisify(crypto.pbkdf2)('password', 'salt', 2, 8, 'md5')).toString('hex'),
    Buffer.from(crypto.hkdfSync('sha256', 'key', 'salt', 'info', 42)).toString('hex'),
    crypto.scryptSync('password', 'salt', 32, { N: 16, r: 2, p: 2 }).toString('hex'),
    (await util.promisify(crypto.scrypt)('password', 'salt', 8, { cost: 16 })).toString('hex'),
    error(() => crypto.pbkdf2Sync('a', 'b', 0, 1, 'md5')), error(() => crypto.pbkdf2Sync('a', 'b', 1, 1, 'x')), error(() => crypto.pbkdf2Sync('a', 'b', 1, 1)),
    error(() => crypto.scryptSync('a', 'b', 1, { N: 3 })), error(() => crypto.hkdfSync('md5', 'a', 'b', 'c', 1e5)),
  ],
  'crypto.subtle.digest': async () => [
    Buffer.from(await crypto.webcrypto.subtle.digest('SHA-256', new TextEncoder().encode('abc'))).toString('hex'),
    Buffer.from(await globalThis.crypto.subtle.digest({ name: 'sha-1' }, new Uint8Array([97]).buffer)).toString('hex'),
  ],

  // zlib. The bytes of a compression can be different: a Node.js for
  // another processor gives other bytes too. So each case has the inverse,
  // or data from Node.js.
  'zlib round trips': () => ['deflate', 'gzip', 'deflateRaw'].map((name) => {
    let inverse = { deflate: 'inflateSync', gzip: 'gunzipSync', deflateRaw: 'inflateRawSync' }[name]
    return ['', 'a', 'héllo €𝄞', 'abc '.repeat(30000)].map((text) => {
      let bytes = zlib[`${name}Sync`](text)
      return [zlib[inverse](bytes).toString() === text, bytes.length < text.length + 40, name === 'deflateRaw' || zlib.unzipSync(bytes).toString() === text]
    })
  }),
  'zlib options': () => [
    zlib.inflateSync(zlib.deflateSync('abcabc', { level: 0 })).toString(),
    zlib.deflateSync('a'.repeat(100), { level: 0 }).length,
    zlib.inflateSync(zlib.deflateSync('abcabc', { level: 9, windowBits: 9, memLevel: 1, strategy: zlib.constants.Z_FIXED })).toString(),
    zlib.inflateSync(zlib.deflateSync('dictionary', { dictionary: Buffer.from('dictionary') }), { dictionary: Buffer.from('dictionary') }).toString(),
    zlib.inflateRawSync(zlib.deflateRawSync('dictionary', { dictionary: Buffer.from('dictionary') }), { dictionary: Buffer.from('dictionary') }).toString(),
    zlib.gunzipSync(zlib.gzipSync('x'), { info: true }).buffer.toString(),
    zlib.gunzipSync(zlib.gzipSync('partial').subarray(0, 16), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString(),
    zlib.gzipSync('a').subarray(0, 10).toString('hex'),
    zlib.deflateSync('a').toString('hex'),
  ],
  'zlib data of Node.js': () => [
    zlib.gunzipSync(Buffer.from('H4sIAAAAAAACA0tJLElUSCvKz1UoyUhVqMrJTFLIT1Pwy09J1csq1lFIgUtDhQAt5Yd1MAAAAA==', 'base64')).toString(),
    zlib.gunzipSync(Buffer.concat([zlib.gzipSync('one '), zlib.gzipSync('two')])).toString(),
    zlib.gunzipSync(Buffer.concat([zlib.gzipSync('one'), Buffer.alloc(5)])).toString(),
    zlib.inflateSync(Buffer.concat([zlib.deflateSync('one'), Buffer.from('more')])).toString(),
  ],
  'zlib errors': () => [
    error(() => zlib.gzipSync(5)), error(() => zlib.gzipSync()), error(() => zlib.inflateSync('abc')), error(() => zlib.gunzipSync(Buffer.from('1f8b', 'hex'))),
    error(() => zlib.gunzipSync(zlib.gzipSync('hello').subarray(0, 15))), error(() => zlib.deflateSync('a', { level: 99 })), error(() => zlib.deflateSync('a', { level: 'x' })),
    error(() => zlib.deflateSync('a', { chunkSize: 1 })), error(() => zlib.createGzip({ windowBits: 1 })), error(() => zlib.inflateSync(zlib.deflateSync('a', { dictionary: Buffer.from('a') }))),
    error(() => zlib.gunzipSync(zlib.gzipSync('a'.repeat(100)), { maxOutputLength: 5 })), error(() => zlib.deflateSync('a', { dictionary: 'a' })), error(() => zlib.gzip('a')), error(() => zlib.inflateRawSync(Buffer.from('ffff', 'hex'))),
    (() => { try { zlib.inflateSync('abc') } catch (e) { return e.errno } })(),
  ],
  'zlib with a callback': async () => [
    (await util.promisify(zlib.gunzip)(await util.promisify(zlib.gzip)('text'))).toString(),
    await rejection(() => util.promisify(zlib.inflate)(Buffer.from('nope'))),
  ],
  'zlib streams': async () => {
    let gzip = zlib.createGzip()
    let gunzip = zlib.createGunzip()
    gzip.pipe(gunzip)
    let text = 'line of text\n'.repeat(20000)
    for (let i = 0; i < text.length; i += 10007) gzip.write(text.slice(i, i + 10007))
    gzip.end()
    let out = []
    for await (let c of gunzip) out.push(c)
    let result = Buffer.concat(out).toString() === text
    let bad = await rejection(() => stream.promises.pipeline(stream.Readable.from([Buffer.from('not gzip data')]), zlib.createGunzip(), new stream.PassThrough().resume()))
    return [result, gzip.bytesWritten, bad, gzip instanceof zlib.Gzip]
  },
  'zlib flush': async () => {
    let deflate = zlib.createDeflate()
    let inflate = zlib.createInflate()
    deflate.pipe(inflate)
    deflate.write('now')
    deflate.flush()
    let [first] = await events.once(inflate, 'data')
    deflate.end('later')
    let [second] = await events.once(inflate, 'data')
    return [first.toString(), second.toString()]
  },
  'zlib.crc32 and codes': () => [zlib.crc32('hello'), zlib.crc32(Buffer.from('lo'), zlib.crc32('hel')), error(() => zlib.crc32(5)), zlib.codes.Z_DATA_ERROR, zlib.codes['-3'], zlib.constants.Z_BEST_COMPRESSION],
}

module.exports = async function run(dir) {
  let results = {}
  for (let [name, fn] of Object.entries(cases)) {
    try {
      let value = await fn({ dir })
      results[name] = value === undefined ? null : value
    } catch (e) {
      results[name] = { failed: `${e && e.name}: ${e && e.message}` }
    }
  }
  // JSON has no `undefined`, no symbol and no bigint: text for them.
  return JSON.parse(JSON.stringify(results, (key, value) => (value === undefined ? '[undefined]' : typeof value === 'bigint' ? `${value}n` : typeof value === 'symbol' ? String(value) : value)))
}
