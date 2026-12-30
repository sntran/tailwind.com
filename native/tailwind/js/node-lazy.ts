// The larger modules of Node.js (`crypto`, `events`, `stream`, `zlib`,
// `string_decoder`) are in a file of their own (`assets/node.js`, from
// `node-entry.ts`). The engine evaluates it at the first use only.

declare function __host(op: string, text?: string): string | undefined

let modules: Record<string, any> | null = null

export function nodeModule(name: string): any {
  if (modules === null) {
    let asset = __host('asset', 'node')
    if (typeof asset !== 'string') throw new Error(`Cannot load the module '${name}': this program does not have it.`)
    modules = (0, eval)(asset) as Record<string, any>
  }
  return modules[name]
}
