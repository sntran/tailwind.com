// The module `stream` of Node.js: the package `readable-stream`, which has
// the streams of Node.js itself. The names that it does not have are here.
import Stream from 'readable-stream/lib/stream.js'
import { unavailable } from './node-errors'

const { Duplex, setDefaultHighWaterMark } = Stream
// The value of Node.js 22.
setDefaultHighWaterMark(false, 64 * 1024)

function duplexPair(options?: any): [any, any] {
  let sides: any[] = []
  let side = (index: number) => {
    let callback: (() => void) | null = null
    let stream = new Duplex({
      ...options,
      read() {
        let resume = callback
        callback = null
        resume?.()
      },
      write(chunk: any, _encoding: string, done: () => void) {
        let other = sides[1 - index]
        if (chunk.length === 0) (globalThis as any).process.nextTick(done)
        else {
          other.wait(done)
          other.stream.push(chunk)
        }
      },
      final(done: () => void) {
        let other = sides[1 - index].stream
        other.on('end', done)
        other.push(null)
      },
    })
    return { stream, wait: (done: () => void) => (callback = done) }
  }
  sides.push(side(0), side(1))
  return [sides[0].stream, sides[1].stream]
}

Stream.duplexPair = duplexPair
// Node.js 22 takes each view of the bytes, and not only a `Uint8Array`.
Stream._isUint8Array = (value: unknown) => ArrayBuffer.isView(value)
for (let name of ['toWeb', 'fromWeb']) {
  for (let kind of ['Readable', 'Writable', 'Duplex']) {
    Stream[kind][name] = unavailable(`stream.${kind}.${name}`, 'this program has no web streams')
  }
}
Stream.default = Stream

export default Stream
