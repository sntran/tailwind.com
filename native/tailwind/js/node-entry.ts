// The entry of `assets/node.js`: the modules of Node.js that are too large
// for the first bundle. The value of the script is an object with each
// module by its name. The engine evaluates it when a module of the project
// loads one of them (`node-lazy.ts`).
import { StringDecoder } from 'string_decoder/'
import crypto from './node-crypto'
import events from './node-events'
import { ReadStream } from './node-read-stream'
import stream from './node-stream'
import zlib from './node-zlib'

const stringDecoder: any = { StringDecoder }
stringDecoder.default = stringDecoder
const streamPromises: any = stream.promises
streamPromises.default = streamPromises

export default {
  crypto,
  events,
  stream,
  'stream/promises': streamPromises,
  string_decoder: stringDecoder,
  zlib,
  ReadStream,
}
