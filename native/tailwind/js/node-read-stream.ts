// `fs.createReadStream` of Node.js: the bytes of one file as a stream.
import { checkInteger } from './node-errors'
import Stream from './node-stream'

const fs: any = (globalThis as any).__tw_builtin('fs')

export class ReadStream extends Stream.Readable {
  constructor(path: unknown, options: any = {}) {
    if (typeof options === 'string') options = { encoding: options }
    options ??= {}
    let { start = 0, end = Infinity } = options
    checkInteger('start', start, 0, Number.MAX_SAFE_INTEGER)
    if (end !== Infinity) checkInteger('end', end, 0, Number.MAX_SAFE_INTEGER)
    let bytes: any = null
    let position = start
    super({
      highWaterMark: 64 * 1024,
      ...options,
      construct(this: any, done: (error?: unknown) => void) {
        try {
          bytes = fs.readFileSync(path)
        } catch (error: any) {
          // Node.js opens the file: the error has the name of that call.
          if (error?.syscall) error.syscall = 'open'
          done(error)
          return
        }
        bytes = bytes.subarray(0, end + 1)
        done()
        this.emit('open', 0)
        this.emit('ready')
      },
      read(this: any, size: number) {
        let chunk = bytes.subarray(position, position + size)
        position += chunk.length
        this.bytesRead += chunk.length
        // Node.js gives each part after the current code.
        ;(globalThis as any).setImmediate(() => {
          if (!this.destroyed) this.push(chunk.length > 0 ? chunk : null)
        })
      },
    })
    let stream = this as any
    stream.path = path
    stream.bytesRead = 0
    stream.start = options.start
    stream.end = end
  }

  close(callback?: (error?: unknown) => void) {
    if (callback) Stream.finished(this, callback)
    ;(this as any).destroy()
  }
}
