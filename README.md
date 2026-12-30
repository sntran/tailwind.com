# tailwind.com

Tailwind CSS 4 in one executable file, with no Node.js. The same file
runs on Linux, macOS, Windows, FreeBSD, NetBSD and OpenBSD, on x86_64
and aarch64 (ARM64).

`tailwind.com` is a Tailwind CSS compiler in Rust, as one
[Actually Portable Executable](https://justine.lol/ape.html) made with
[Cosmopolitan Libc](https://github.com/jart/cosmopolitan), in the way of
[BEAM.com](https://github.com/sntran/BEAM.com). The build uses the
`cosmocc` of [sntran/cosmopolitan](https://github.com/sntran/cosmopolitan):
the official `cosmocc` 5.1.0 with the patches of BEAM.com, for Windows
on ARM64, macOS on arm64 and Linux on Rosetta. It takes the place of:

- **The official `tailwindcss` program**: the same options, the same
  output, in one file of about 23 MB for all the systems and both CPUs.
- **The Hex package `tailwind`** in a Phoenix project: this repository
  is also an Erlang and Elixir project with the application name
  `tailwind`, the module `Tailwind`, and the tasks `mix tailwind` and
  `mix tailwind.install`.

The compiler follows Tailwind CSS 4.3.5 file by file. The tests compare
its output with the recorded output of the official compiler: see
[Compatibility](#compatibility).

The compiler can also compile as each older version of Tailwind CSS 4,
from 4.0.0, and the file has the official compiler of each of these
versions too: see [Versions of Tailwind CSS](#versions-of-tailwind-css).

## Quick start

```sh
curl -fLO https://github.com/sntran/tailwind.com/releases/latest/download/tailwind.com
sh ./tailwind.com --input app.css --output dist/app.css --minify
```

On Windows, run `tailwind.com` in the command prompt. With no `--input`,
the input is `@import "tailwindcss";`. The stylesheets of Tailwind CSS
(`tailwindcss`, `tailwindcss/theme`, `tailwindcss/preflight`,
`tailwindcss/utilities`) are in the file.

```
tailwind.com [--input input.css] [--output output.css] [--watch] [--poll=ms] [options…]

-i, --input      Input file (- for stdin)
-o, --output     Output file (default: stdout)
-w, --watch      Watch for changes and rebuild as needed; --watch=always
                 keeps the watch when stdin closes
    --poll       Use polling instead of file system events (--poll=ms
                 sets the interval)
-m, --minify     Optimize and minify the output
    --optimize   Optimize the output without minifying
    --map        Generate a source map: in the output, or with --map=FILE
                 in a file
    --cwd        The current working directory
    --silent     Suppress non-error output
-h, --help       Display usage information
-v, --version    The versions of this program and of Tailwind CSS
```

## Phoenix

In `mix.exs`, replace the Hex package `tailwind`:

```elixir
{:tailwind, github: "sntran/tailwind.com", tag: "v0.7.0", runtime: Mix.env() == :dev}
```

The modules of a release download the `tailwind.com` of that release.
With no `tag`, the modules come from `main`.

The configuration of the project does not change:

```elixir
config :tailwind,
  version: "4.3.5",
  my_app: [
    args: ~w(
      --input=assets/css/app.css
      --output=priv/static/assets/css/app.css
    ),
    cd: Path.expand("..", __DIR__)
  ]
```

`version` can be each version of Tailwind CSS 4, for example the
`"4.3.0"` of a new Phoenix 1.8.9 project: the file has all of them.

`mix tailwind.install` downloads `tailwind.com` to the priv directory of
the application `tailwind` (`Tailwind.install_path/0`), and
`mix tailwind my_app` runs it. The watcher of the endpoint
(`tailwind: {Tailwind, :install_and_run, [:my_app, ~w(--watch)]}`) works
as before: the watch stops when the Phoenix server stops.

A new Phoenix project has `@plugin` lines in `assets/css/app.css` (for
heroicons and daisyUI). These plugins are JavaScript. The program runs
them: see [JavaScript plugins and configs](#javascript-plugins-and-configs).
The output for the project of `mix phx.new` is the same as the output of
the official program, byte for byte, for the two layouts of Phoenix 1.8:
daisyUI in `assets/vendor` (to 1.8.5), and daisyUI in `deps/` with
`NODE_PATH` and the `phoenix-colocated` import (1.8.6 and later).

A release has the priv directory of the application `tailwind`, so a
program can build CSS at run time with `Tailwind.run/2`. For that, the
line of the dependency must not have `runtime: Mix.env() == :dev` (the
line of a new Phoenix project): without it, the release does not have
the application `tailwind`. In a program of BEAM.com, `tailwind.com` runs
from `/zip`.

An Erlang project uses the module `tailwind` (`tailwind:install/0`,
`tailwind:run/2`), with the same configuration in the application
environment.

The program can also run in the Erlang VM, as a NIF: no process and no
download, and a small build takes a third of the time. A builder (for
example the builder of BEAM.com) builds the NIF and puts it in `priv`,
and the project does not change. See [`docs/NIF.md`](docs/NIF.md).

`mix format` can sort the classes of the templates, as the Prettier
plugin of Tailwind CSS does, with the theme and the version of the
project: put `Tailwind.Formatter` before
`Phoenix.LiveView.HTMLFormatter` in the `plugins` of `.formatter.exs`.
See [`docs/FORMATTER.md`](docs/FORMATTER.md).

CSS functions, mixins, conditions and tree counting (`@function`,
`@mixin`, `@apply --name`, `if()`, `@when`, `sibling-index()`) need the
optimizer: add `--optimize` to the arguments of the profile, so the
watcher in development lowers them too. See
[`docs/MIXINS.md`](docs/MIXINS.md).

## npm

This repository is also the npm package `tailwind.com`:

```sh
npx tailwind.com -i app.css -o dist/app.css --minify
```

The package does not hold `tailwind.com`. At the first run,
`npx tailwind.com` downloads the file of its release from GitHub, and
checks its SHA-256 against the value that the package holds. Then the
file stays in the cache (`~/.cache/tailwind.com/npm/`).

- `TAILWIND_COM`: the path of a `tailwind.com` to use. Then nothing is
  downloaded.
- `TAILWIND_COM_DOWNLOAD`: the URL of a directory with the file
  `tailwind.com`, in place of the GitHub release.
- `TAILWIND_COM_CACHE`: the cache directory.

The package has the WebAssembly module too, so a program in Node.js 22
or later can run the compiler in its own process, with no download:

```js
import { run, runWasm } from 'tailwind.com';

// The native program:
await run(['-i', 'app.css', '-o', 'dist/app.css', '--minify']);

// The same program as WebAssembly. The directory `cwd` is all that it sees.
const { status, stdout, stderr } = await runWasm(['-i', 'app.css'], { cwd: 'project' });
```

`import wasm from 'tailwind.com/tailwind.wasm'` gives the module itself,
for another WASI host. In a bundler for the browser, the condition
`browser` gives `tailwind-browser.wasm` in its place.

### In the browser

From 0.5.0, on a page, the package works as the Play CDN of Tailwind CSS: it builds
the CSS of the page from its classes, and builds again when they change.
The input CSS can be a file, as for a build on the disk:

```html
<link rel="stylesheet" type="text/tailwindcss" href="/assets/app.css">
<script src="https://cdn.jsdelivr.net/npm/tailwind.com@0.6"></script>
```

- The browser does not apply a stylesheet with the type
  `text/tailwindcss`. The script gets the file, and the files of its
  `@import`, `@reference`, `@plugin` and `@config` with a path (`./`,
  `../` or `/`). It also gets the files that the JavaScript or
  TypeScript of a plugin imports with a path. A path with no extension
  finds the file as Node.js does (`./plugin` gives `./plugin.js`). The
  CSS goes after the `<link>`, so it has the same place in the cascade as
  the output of a build.
- The CSS is the same as the output of a build of the same files on the
  disk, for the classes of the page. A test in CI compares the two.
- To build on the disk later, remove the `<script>`, remove `type`, and
  set `href` to the output of the build:
  `<link rel="stylesheet" href="/assets/app.out.css">`.
- Each second, while the page is visible, the script gets the files of
  the site again, and builds again when one changes. A server with ETag
  or Last-Modified answers 304, so this is small. A change of `href` (a
  live reload) gets the files at once.

The input CSS can also be in the page, as for the Play CDN:

```html
<script src="https://cdn.jsdelivr.net/npm/tailwind.com@0.6"></script>
<style type="text/tailwindcss">
  @plugin "@tailwindcss/typography";
  @theme { --color-brand: #0d9488; }
</style>
```

- A path in the `<style>` (`@import "./extra.css"`) finds the file from
  the URL of the page.
- With no `@import`, `@import "tailwindcss";` comes first. The CSS is
  the same as the CSS of the browser build of Tailwind CSS
  (`@tailwindcss/browser`). A test in CI compares the two.
- The plugins in the program work with `@plugin`:
  `@tailwindcss/typography`, `@tailwindcss/forms` and
  `@tailwindcss/aspect-ratio`.
- After each build, the document gets the event `tailwind.com:build`.
- The program for a browser (`tailwind-browser.wasm`) has no Lightning
  CSS and no JavaScript engine: about 0.8 MB with compression. It lowers
  the new CSS of the input (`@function`, `@mixin`, `if()`, `@when`,
  `sibling-index()`, `round()`, ...) for the browsers of Tailwind CSS, as
  `--optimize` does ([`docs/MIXINS.md`](docs/MIXINS.md)). The plugins
  of `@plugin` and `@config` run in the JavaScript engine of the browser,
  with JS Promise Integration: also ES modules and TypeScript files, but
  not a module with a top-level `await`. The plugin layer of Tailwind CSS
  adds about 45 KB.
- The first build waits for the end of the HTML, and the page stays
  hidden until its first CSS (at most 3 seconds), so it does not show
  with no style. The last CSS of each page stays in `localStorage`: the
  next load is styled at once, and the build replaces it.
- In Chromium, with a network of 20 Mbps, the first visit shows the
  styled page in about 0.6 s (0.8 s with the typography plugin), and a
  reload in about 50 ms. A build after
  a change takes about 15 ms. Use it for development, prototypes and
  editors, not for a production site.

In a bundler (Vite, webpack, esbuild) and in a Web Worker, the condition
`browser` of the package gives `runWasm` with the files in memory:

```js
import { runWasm } from 'tailwind.com';

const { status, stdout } = await runWasm(['-i', 'app.css'], {
  files: { 'app.css': '@import "tailwindcss";', 'index.html': html },
});
```

With no `-o`, the CSS is in `stdout`. Vite and webpack copy
`tailwind-browser.wasm` and the JavaScript files of the plugins with the
files of the site. For a bundler that does not copy them (esbuild), copy
`runtime/` of the package to the site, and give its URL in the option
`runtime`. For `--minify` and the command `canonicalize`, give the URL
of `tailwind.wasm` in the option `wasm`.

Each release also publishes the package to GitHub Packages, with the
name `@sntran/tailwind.com` (registry `https://npm.pkg.github.com`), and
holds the package file itself.

## Versions of Tailwind CSS

One `tailwind.com` compiles for each version of Tailwind CSS 4. The
variable `TAILWINDCSS_VERSION` selects the version, and the Erlang and
Elixir modules set it from `version` of the configuration:

To try the versions with no install, open the site:
<https://sntran.github.io/tailwind.com/>. It runs `tailwind.wasm` in the
browser, and compares two versions, or the Rust compiler with the
official compiler of one version ([`docs/SITE.md`](docs/SITE.md)).

```sh
TAILWINDCSS_VERSION=4.1.18 sh ./tailwind.com -i app.css -o dist/app.css
```

The file has two engines:

- **The native engine** is the Rust compiler. It follows version 4.3.5,
  and it has a switch for each behavior that changed since 4.0.0, so it
  serves each version from 4.0.0 to 4.3.5, also with JavaScript plugins
  ([`docs/SWITCHES.md`](docs/SWITCHES.md)). It is the
  fast one: about 12 ms for a Phoenix project, in each version.
- **The script engine** is the official compiler of the npm package
  `tailwindcss` of a version (one JavaScript file with no dependency),
  with no change, in the QuickJS of the file. It needs about 83 ms for
  the same project, and the official programs need 139 ms to 186 ms. The
  package of each version is in the ZIP directory of the file: an APE
  file is also a ZIP file. The file has the newest package in full, and
  each older version as a small patch: the differences from the next
  newer version. So the 48 versions from 4.0.0 to 4.3.5 are 0.37 MB of
  the file.

A new version of Tailwind CSS thus needs one line in the file
[`PACKAGES`](PACKAGES), and no change of the code. The port to the
native engine can come later.

For another version than 4.3.5, the scanner and the optimizer are still
the code of this file: with `--minify` or `--optimize`, the text can be
different from the official program of that version in small details.
See [`docs/VERSIONS.md`](docs/VERSIONS.md).

## Compatibility

The output of the official compiler is the specification. `cargo test`
replays these records of Tailwind CSS 4.3.5 (`tests/upstream`), and
expects the same text, byte for byte:

| Record | Size |
|---|---|
| Each `compile` call of the unit tests of Tailwind CSS | 2,334 calls |
| Each class of the default design system, each variant, 6,000 random candidates and 784 edge cases, one at a time | 75,082 candidates |
| The same candidates in one build (the sort of the output) | 24 MB of CSS |
| `@import "tailwindcss"` with real-world classes, also through the optimizer | 686 candidates |
| The official command line program on small projects, also the warnings of the optimizer and of `@utility` | 20 projects |
| The source maps of the official compiler and of its optimizer | 317 stylesheets |
| The official command line program with `--map`, also with a JavaScript plugin and config | 29 projects |
| The command `canonicalize`: each call of the unit tests of the official code, and the official program on 400 random lists (4.3.5, 4.3.4 and 4.3.2) | 1,914 calls, 13 projects |
| The official command line program on projects with JavaScript and TypeScript plugins and configs (daisyUI, heroicons, `@tailwindcss/typography`, `@tailwindcss/forms`, two Phoenix projects) | 100 projects |
| The `compile` calls of the unit tests of Tailwind CSS that load a JavaScript plugin or config | 296 calls |
| Node.js 22 for the parts of Node.js that a plugin gets (`Buffer`, `URL`, timers, `fs`, `util`, ...), and for the files that `require` and `import` find | 174 values, 160 questions |

The second command of the official program, `canonicalize`, is also
there, with the same options and the same output:

```sh
$ tailwind.com canonicalize "py-3 p-1 px-3" "w-[16px] h-[16px] bg-[#FFF]"
p-3
size-[16px] bg-white
```

It gives the canonical form of each list of classes: one class for more
classes when the CSS is the same, the bare value of an arbitrary value,
the new names of old classes, and the sort of the official Prettier
plugin. `--css app.css` uses the theme and the plugins of the project,
and `--stream` reads one list from each line of the standard input. It
runs in about 0.6 s with 135 MB of memory, and the official program in
about 3.1 s with 560 MB: the first list makes an index of all the
classes. `cargo test` replays each call
of the unit tests of the official code (1,914 calls).

See [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md) for the results and
the known differences, and [`docs/TESTING.md`](docs/TESTING.md) for the
other tests: unit tests from the test files of Tailwind CSS, property
tests, and a TLA+ model of the watch.

[`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) compares the time, the memory
and the size with the official npm CLI and the official standalone
program. For example, the Phoenix project: 12 ms with `tailwind.com`,
186 ms with the npm CLI and 139 ms with the standalone program. A
project with daisyUI: 182 ms, 310 ms and 251 ms, with 13 MB of memory in
place of 103 MB and 89 MB.

CI runs `tailwind.com` on Linux (x86_64 and aarch64), macOS (26 and 27
on arm64, and x86_64), Windows (x86_64 and ARM64), FreeBSD, NetBSD and
OpenBSD 7.3 (x86_64, in a VM): the projects of the official program,
and the watch with the file events of each system (inotify, kqueue,
`ReadDirectoryChangesW`) and with the poll. A test checks that each
system runs the code for its CPU.

A differential fuzzer also compares the two compilers live on new random
stylesheets, classes and projects, in CI for each change of the compiler
and each night.

The scanner of source files is the Rust code of Tailwind CSS itself
(`crates/oxide`, a copy with no change in `native/scanner`), and `--minify` and `--optimize` use the same
version of Lightning CSS with the same options.

## JavaScript plugins and configs

`@plugin` and `@config` work. The file has a JavaScript engine
([QuickJS](https://bellard.org/quickjs/)), and the plugin API is the
JavaScript of Tailwind CSS itself (`addBase`, `addUtilities`,
`matchUtilities`, `addComponents`, `matchComponents`, `addVariant`,
`matchVariant`, `theme()`, `config()`, `plugin.withOptions`, presets,
`darkMode`, `prefix`, `important`, `content`, `blocklist`).

- A module is a CommonJS file or an ES module (`.js`, `.cjs`, `.mjs`),
  a TypeScript file (`.ts`, `.mts`, `.cts`), or a JSON file. `require`
  and `import` find relative files and packages in `node_modules`
  (`exports`, `imports` and `main` of `package.json`), and the
  directories of `NODE_PATH`.
- **TypeScript**: `@config "./tailwind.config.ts"` and
  `@plugin "./plugin.ts"` work. The program removes the types. It does
  not check them, as the official program.
- `tailwindcss/plugin`, `tailwindcss/colors`, `tailwindcss/defaultTheme`
  and `tailwindcss/lib/util/flattenColorPalette` are in the file. A
  project needs no `node_modules` for them.
- `@tailwindcss/forms`, `@tailwindcss/typography` and
  `@tailwindcss/aspect-ratio` are in the file, as in the standalone
  program of Tailwind CSS: `@plugin "@tailwindcss/typography"` works
  with no `node_modules`.
- A module gets a part of Node.js: `Buffer`, `URL`, `TextEncoder`,
  `setTimeout`, `structuredClone`, `process.env`, and the modules `fs`
  (reads only), `path`, `os`, `url`, `util`, `assert`, `module`,
  `crypto`, `events`, `stream` and `zlib`.
- A module cannot write files, start a process, or open a network
  connection: such a call throws an error that names the rule (see
  [`SECURITY.md`](SECURITY.md)).
- The watch builds again when a plugin or config file changes.

What does not work:

- **The other modules of Node.js** (`vm`, `readline`, ...), `Intl` and
  `Temporal`. A plugin that needs them at load time gives an error. The
  ciphers and keys of `crypto`, and Brotli of `zlib`, give an error at
  the call.
- **JSX and decorators** in a TypeScript file.
- **`import "tailwindcss"` for a value** in a config (the full compiler
  as a JavaScript module), when `node_modules` does not have the package. `import type { Config } from "tailwindcss"`
  works: a type import has no JavaScript.

See [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md) for all the
differences.

## Limits

- **Source maps of the stylesheets in the file**: with `--map`, a
  source of a stylesheet of Tailwind CSS that is in the program has the
  path `/$tailwindcss/NAME.css`. With `node_modules/tailwindcss` in the
  project, the path is the path of the file, as with the official
  program.
- **Windows on ARM64**: the PE header of an APE file is for AMD64, so
  Windows starts the x86_64 half in its x64 emulation. That half writes
  the loader of the aarch64 half (`.ape-arm64-HASH.exe`, 7 KB) to the
  directory of the temporary files, and starts the aarch64 half with
  it. This costs about 44 ms for each start, and a build is faster:
  116 ms in place of 189 ms for a small project, and 479 ms in place of
  726 ms for the Phoenix project with daisyUI. When Windows does not
  let the loader run there (for example, a policy that blocks programs
  in the directory of the temporary files), the file runs in the x64
  emulation.
- **NetBSD and OpenBSD**: the `sh` of NetBSD cannot read an APE file.
  Start the file there with the APE loader of cosmocc
  (`ape-x86_64.elf tailwind.com`). Cosmopolitan supports OpenBSD 7.3 or
  earlier.
- **`canonicalize`** has one algorithm, the one of Tailwind CSS 4.3.5,
  for each version of Tailwind CSS: see
  [`docs/VERSIONS.md`](docs/VERSIONS.md). For 4.2.2 to 4.3.0, the result
  can be better than the result of the official command of that version.
- **Tailwind CSS 3** (a project with only `tailwind.config.js` and
  `@tailwind` rules, and `version: "3.x"`) does not work: it is another
  program. Use the official Hex package or program for it.

See [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Rust

The compiler is also a Rust crate, `tailwind`, with the library
`tailwind`: compile a stylesheet and build the CSS of the candidates in a
Rust program, as each version of Tailwind CSS 4. The scanner of Tailwind
CSS is `tailwind::scanner`. See [`native/tailwind/README.md`](native/tailwind/README.md).
The release job publishes it to crates.io.

## WebAssembly

`tailwind.wasm` of each release is the same program for WASI
(`wasm32-wasip1`): it runs in Node.js, Wasmtime, and other hosts with a
WASI file system. It has the same JavaScript engine for `@plugin` and
`@config`, with TypeScript and the three plugins in the file. The site
runs it in the browser, with a small WASI host in JavaScript
(`js/wasi.mjs`, [`docs/SITE.md`](docs/SITE.md)).

`tailwind-browser.wasm` of each release is the program for a browser,
for builds: no Lightning CSS, no JavaScript engine and no command
`canonicalize`, about 0.8 MB with compression, and `tailwind.wasm` is
about 1.9 MB. Its plugins run in the JavaScript engine of the host, with
JS Promise Integration (`js/engine.mjs`): a browser, or Node.js 24 or
later. `--optimize` only lowers the new CSS functions and mixins, and
`--minify` and `canonicalize` give an error.
The condition `browser` of the npm package gives it.

## Documentation

| File | What |
|---|---|
| [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md) | The results against Tailwind CSS, and the known differences. |
| [`docs/VERSIONS.md`](docs/VERSIONS.md) | The versions of Tailwind CSS in the file, and the two engines. |
| [`docs/SWITCHES.md`](docs/SWITCHES.md) | The Rust compiler as an older version: how to write a switch, and the list of the changes of Tailwind CSS 4.3. |
| [`docs/INTERNALS.md`](docs/INTERNALS.md) | The parts of the compiler and of the file, and how they relate to Tailwind CSS. |
| [`docs/BUILDING.md`](docs/BUILDING.md), [`docs/TESTING.md`](docs/TESTING.md) | Build `tailwind.com`, and the tests. |
| [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md) | The time, the memory and the size, against the official programs. |
| [`docs/SITE.md`](docs/SITE.md) | The site on GitHub Pages: `tailwind.wasm` in the browser, with each version. |
| [`docs/MIXINS.md`](docs/MIXINS.md) | CSS functions, mixins, conditions, tree counting and math (`@function`, `@mixin`, `if()`, `@when`, `sibling-index()`, `round()`, `progress()`): the optimizer lowers them for the browsers of Tailwind CSS. |
| [`docs/FORMATTER.md`](docs/FORMATTER.md) | The sort of classes of HEEx templates with `mix format`, as the Prettier plugin of Tailwind CSS does. |
| [`docs/NIF.md`](docs/NIF.md) | The program as a NIF in the Erlang VM, for a builder such as the builder of BEAM.com. |
| [`docs/SYNC.md`](docs/SYNC.md) | Move to a new version of Tailwind CSS. |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | What comes next. |
| [`CHANGELOG.md`](CHANGELOG.md) | The changes of each version. |

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Report a security problem in
private: see [`SECURITY.md`](SECURITY.md).

## License

tailwind.com is licensed under the [Apache License 2.0](LICENSE). The
compiler is a port of Tailwind CSS (MIT License), and the file
`tailwind.com` contains other software under its own licenses:
[`NOTICE`](NOTICE) names them, and the license texts are in
[`licenses/`](licenses).
