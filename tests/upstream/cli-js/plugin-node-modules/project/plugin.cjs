const EventEmitter = require('events')
const zlib = require('zlib')

// CSS that is in the file as gzip data, as in a package of icons.
const data = 'H4sIAAAAAAACA6tWyk0szvbMTUxPVbJSKi3K0YhRSkksSbTKBAnpF5ela1fk5uioGjsXl6Xrqxq7xihpKukopWQWF+QkVipZKWXm5WTmpeom5eQnZyvVAgAFYTi5TwAAAA=='
class Steps extends EventEmitter {
  run() {
    for (let i = 1; i <= 3; i++) this.emit('step', i)
  }
}

module.exports = function ({ addUtilities }) {
  const steps = new Steps()
  steps.on('step', (i) => addUtilities({ [`.step-${i}`]: { order: String(i) } }))
  steps.run()
  addUtilities({ '.packed': JSON.parse(zlib.gunzipSync(Buffer.from(data, 'base64')).toString()) })
}
