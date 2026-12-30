import { createHash, createHmac, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { Transform } from 'node:stream'
import { StringDecoder } from 'node:string_decoder'
import { fileURLToPath } from 'node:url'

const bytes = fs.readFileSync(fileURLToPath(new URL('./icons.txt', import.meta.url)))

// The lines of a file, with a stream of objects.
class Lines extends Transform {
  rest = ''
  decoder = new StringDecoder('utf8')

  constructor() {
    super({ readableObjectMode: true })
  }

  _transform(chunk, encoding, done) {
    const parts = (this.rest + this.decoder.write(chunk)).split('\n')
    this.rest = parts.pop()
    for (const part of parts) this.push(part.split(': '))
    done()
  }
}

const icons = {}
const lines = new Lines()
for (let i = 0; i < bytes.length; i += 4) lines.write(bytes.subarray(i, i + 4))
for (let line = lines.read(); line !== null; line = lines.read()) icons[line[0]] = line[1]

if (!/^[0-9a-f-]{36}$/.test(randomUUID())) throw new Error('no UUID')

export default function ({ addUtilities, matchUtilities }) {
  addUtilities({
    '.hash-text': { content: `"${createHmac('sha1', 'key').update('text').digest('base64')}"` },
    '.hash-file': { content: `"${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}"` },
  })
  matchUtilities({ icon: (value) => ({ width: value }) }, { values: icons })
}
