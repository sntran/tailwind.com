# Changelog

All important changes to this project are in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The
version of the package is in `mix.exs`, `package.json`,
`src/tailwind.app.src` and `native/tailwind/Cargo.toml`. Each release
also names its version of Tailwind CSS (see `UPSTREAM`).

## Unreleased

### Added

- The modules `crypto`, `events`, `stream` (with `stream/promises`),
  `string_decoder` and `zlib` of Node.js for the JavaScript of `@plugin`
  and `@config`, and the global `crypto`. `crypto` has the hashes, HMAC,
  the key derivation and the random values, and no ciphers and keys.
  `zlib` has deflate and gzip, and no Brotli. See
  `docs/COMPATIBILITY.md`, "JavaScript modules".
- `fs.createReadStream`, and the functions of `Buffer` for numbers
  (`readUInt32LE`, `writeDoubleBE`, ...).
- A `.tsx` file as a config or a plugin: it loses its types, as a `.ts`
  file. JSX in it is a syntax error, as with the npm program of Tailwind
  CSS.

### Changed

- An exception in a function of `process.nextTick` or `queueMicrotask`
  stops the build, as in Node.js. It was lost.

### Fixed

- On Windows on ARM64, the program could stop with a panic of `rayon`
  when it ran in the x64 emulation of Windows (about 1 of 5,000 starts).
  The program runs there only when its ARM64 loader cannot start. The
  emulation does not keep the order of two loads of x86 when the first
  one has an address of the stack pointer. A thread then saw that a job
  was done, but not its result. The program now has one more barrier at
  this place, in its copy of `rayon-core` (`native/rayon-core.patch`).
- `@apply --name[ flex`, and other text with a bracket that is not
  closed or that is not the call of a mixin, gives the error of the
  official program again. The program kept such a rule in the output.
- With `--optimize` or `--minify`, a custom property with a value of only
  white space (`[--x:_]`) keeps this white space when the stylesheet also
  has something to lower, such as `pow()` or `round()`.

## 0.7.0 - 2026-12-25

A build with Cosmopolitan 5.1.0. The native NIF objects need a `beam.com`
that is also a build of Cosmopolitan 5.1.0.

### Changed

- The program and the NIF now build with cosmocc 5.1.0-patched.2 of
  sntran/cosmopolitan: the official cosmocc 5.1.0 with the patches of
  BEAM.com. An error of the system has the text and the number of Linux
  on each system.
- The native NIF objects (`libtailwind_nif.x86_64.o` and
  `libtailwind_nif.aarch64.o`) load only in a `beam.com` with
  Cosmopolitan 5.1.0. For an older `beam.com`, use the objects of 0.6.2.

## 0.6.2 - 2026-12-08

Two fixes for Rosetta 2 on Apple silicon (an x86_64 Linux container): a
build with a large plugin, such as daisyUI, no longer stops the process
or the Erlang VM of the NIF, and the program no longer stops at its exit.

### Fixed

- Under Rosetta 2 (an x86_64 Linux container on Apple silicon), a build
  with a large plugin, such as daisyUI, stopped the process at random
  with SIGSEGV: in the NIF, also the Erlang VM. On x86_64, QuickJS keeps
  a pointer in 47 bits. Under Rosetta, `realloc()` of a large block can
  move it above 2^47, and QuickJS lost bit 47 of the pointer. Now
  QuickJS has its own memory functions (`native/tailwind/c_src/js.c`):
  a new size is a new block and a copy, never a `realloc()`, and a block
  with a byte above 2^47 is refused ("out of memory", not a crash).
- Under Rosetta 2, the program stopped with SIGSEGV at its exit after
  each build, also with no plugin. The libc unmapped the stack of the
  run thread at a wrong address, over the program image. The program and
  the NIF now build with cosmocc 4.0.2-patched.8 of sntran/cosmopolitan
  (C45 of its `PATCHES.md`): the stack of a thread does not take the
  memory of another map, and the estimate of the main stack starts above
  the vdso.

## 0.6.1 - 2026-12-01

Two fixes of the optimizer, and a release job that can run again after a
publication failed. With `--optimize` or `--minify`, a math function with
fixed values in a custom property or a value with `var()` gets its value
(`pow(1.2, 2)` is `1.44`), and an `@apply` of utilities in the block of
the `@apply` of a mixin is compiled, as in the official program.

### Changed

- The release job stages the npm package (`npm stage publish`, with
  trusted publishing and no token), and the owner approves the version
  on npmjs.com with 2FA. A version that npm or GitHub Packages has
  already is not published again. The crates go to crates.io one at a
  time, and the job waits until the index of crates.io lists each one
  (cargo waits only 60 s, and for 0.6.0 crates.io was slower). So
  "Re-run failed jobs" continues a release after a publication failed
  (`docs/BUILDING.md`).

### Fixed

- With `--optimize` or `--minify`, a math function with only fixed values
  in a custom property, or in a value with `var()`, gets its value:
  `--p: pow(1.2, 2)` is `--p: 1.44`, and `sqrt(4)` is `2`. Before, it
  stayed, and a browser with no `pow()` and `sqrt()` (Chrome 111 to 119,
  a target of Tailwind CSS) could not use the value. Lightning CSS keeps
  such a value as tokens, and computes a fixed call only in a value that
  it parses. A modular scale with `@function` (`pow(1.2, var(--n))` with
  a number) had the fault. The program for a browser
  (`tailwind-browser.wasm`) computes each call with fixed values, also in
  a normal property (issue #42).
- An `@apply` of utilities in the block of the `@apply` of a mixin
  (`@apply --box { @apply flex; }`) is compiled, as in the official
  program: the block gets `display: flex`. Before, the port did not look
  in the block, and the `@apply` stayed. With `--optimize` or
  `--minify`, the lowering of the mixin then put `@apply flex;` into the
  rule, with the warning "Unknown at rule: @apply" (issue #44).

## 0.6.0 - 2026-11-20

The second command of the official program, `canonicalize`, and the
canonical form of class lists in `mix format`. A build with JavaScript
plugins is faster: the program reads the bytecode of the plugin layer,
and a Phoenix project with daisyUI builds in about 120 ms, not 142 ms.
The messages are the messages of the official program: the help text,
the colors, the error box, the watch, and a warning before an error.
The file runs as native code on Windows on ARM64, and is built with the
`cosmocc` of sntran/cosmopolitan, which has the patches of BEAM.com.

### Added

- The command `canonicalize`, with the same options and the same output
  as the command of the official program:
  `tailwind.com canonicalize "py-3 p-1 px-3"` gives `p-3`. It gives the
  canonical form of each list of classes, sorted as the official
  Prettier plugin sorts them: one class for more classes when the CSS is
  the same (`w-[16px] h-[16px]` is `size-[16px]`), bare values
  (`mt-[1rem]` is `mt-4`), the new names of old classes
  (`bg-gradient-to-r` is `bg-linear-to-r`), and the new forms of variants
  (`[&>*]:flex` is `*:flex`). `--css` uses the theme and the plugins of
  a stylesheet, `--format` gives `text`, `json` or `jsonl`, and
  `--stream` reads one list from each line of the standard input. A run
  takes about 0.6 s and 135 MB of memory, and 3.1 s and 560 MB for the
  official program: the first list makes an index of all the classes
  (`docs/BENCHMARKS.md`). The command works as each version
  of Tailwind CSS from 4.0.0: the algorithm is the one of 4.3.5, and a
  replacement is always a class of the selected version, with the same
  CSS in that version. On 400 random lists, the result is the result of
  the official command of 4.3.2, 4.3.3 and 4.3.4. For 4.2.2 to 4.3.0, it
  can be different, because the newer algorithm makes one class of more
  classes in more cases (`docs/VERSIONS.md`).
- `Tailwind.Formatter` has the option `canonicalize: true`: `mix format`
  gives each class list of a template its canonical form, with the
  command `canonicalize`. One run of `canonicalize --stream` serves all
  the files of a run of `mix format`.
- Windows on ARM64: the file runs its aarch64 half as native code. The
  ZIP of the file has the loader `ape-arm64.exe` (7 KB). Windows starts
  the x86_64 half in its x64 emulation, and that half writes the loader
  to the directory of the temporary files (`.ape-arm64-HASH.exe`) and
  starts the aarch64 half with it. When the loader cannot run, the file
  continues in the x64 emulation. On `windows-11-arm`, a small build
  takes 116 ms in place of 189 ms, and the Phoenix project with daisyUI
  479 ms in place of 726 ms; the start through the x86_64 half costs
  about 44 ms. The watch uses the file events of Windows in the aarch64
  half too.
- `tailwind_nif:open/2`, `write/2`, `close/1` and `stop/1`: a run of the
  NIF with a standard input, for `canonicalize --stream`.
- The Cargo feature `canonicalize` (in `cli`): the command, the class
  list and the suggestions. `tailwind-browser.wasm` does not have it, so
  its size stays the same; `runWasm` gives `canonicalize` to
  `tailwind.wasm` with the option `wasm`, as for `--minify`.

### Changed

- A build with `@plugin` or `@config` is faster. The build makes the
  bytecode of the plugin layer of Tailwind CSS (`assets/compat.js`), and
  the program reads it at each start, in place of a compile of its text
  (about 15 ms). The bytecode is not in the repository: a port of a new
  version needs no step for it. A Phoenix project with daisyUI builds in
  about 120 ms, not 142 ms, and a stylesheet with one small plugin in
  48 ms, not 64 ms (`docs/BENCHMARKS.md`).
- The process keeps the bytecode of each plugin and of the plugin layer
  of an older version: a full build of the watch (after a change of the
  input) and a run of the NIF do not compile the same text again. With
  daisyUI, a full build of the watch takes about 111 ms, not 145 ms.
- The build uses the `cosmocc` 4.0.2-patched.1 of
  [sntran/cosmopolitan](https://github.com/sntran/cosmopolitan): the
  official `cosmocc` 4.0.2 with the patches of BEAM.com. The compilers
  are the same. The patches give the aarch64 libc a Windows layer and
  the loader of Windows on ARM64 (C58 in `docs/UPSTREAM.md` of
  BEAM.com), a loader for macOS on arm64 that checks its fixed addresses
  (C51, C57), and an x86_64 loader with segments that can be read, so
  the file can start in a Linux container for x86_64 on Apple silicon
  (Rosetta, C49). On Windows, `close()` of a written file no longer
  waits for the disk (C64). `scripts/cosmo.sh` checks the SHA-256 of the
  release, and `tests/ape_loader.sh` checks the segments of the x86_64
  loader in the file.
- CI also tests `tailwind.com` on Windows 11 on ARM64
  (`windows-11-arm`) and on macOS 27 on arm64 (`xcode-27`).
  `tests/arch.sh` checks that each system runs the code for its CPU.
  The job `starts` starts the file 2000 times on macOS 26 and 27 on
  arm64 and on Windows 11 on ARM64 (`tests/starts.sh`), where a loader
  maps the aarch64 half at fixed addresses. On Windows on ARM64, it also
  starts a copy in the x64 emulation 500 times.
- The workflow Remote SSH can start a session on `windows-11-arm`. It
  installs the OpenSSH server of Windows when the Git of the runner has
  no `sshd`.

### Fixed

- A warning of the compiler (a data type that `--value()` of `@utility`
  cannot have) comes before the error of the same stylesheet, as in the
  official program. Before, the error removed the warning. A compile with
  a module loader gives each warning to its `console` at once.
- The help text is the text of the official program: the same layout,
  the dots, the defaults, and the width of the terminal. With no
  arguments on a terminal, the program and `tailwind.com build` show the
  help, as the official program. `-v, --version` still works, and the
  help does not show it.
- The colors of the messages follow the rules of the official program:
  the error box always has its colors, `Done in` has the color of its
  time, and the other colors follow `NO_COLOR`, `FORCE_COLOR`, `CI`,
  `TERM=dumb` and a standard output that is a terminal. A long error
  message wraps at the width of the terminal.
- The watch prints `Done in` after each change of a source file, also
  when the output stays the same, and also after an error, as the
  official program. Before, it printed it only for a new output.
- `--watch --poll` shows `Polling for changes…` on the last line, and
  hides the cursor until the watch ends, as the official program. The
  cursor comes back at the end of the watch, and for Ctrl+C (the exit
  status 130) and SIGTERM (143).
- The first argument is an invalid command only when it is not an option,
  as in the official program: `tailwind.com build extra` builds.
- The compiler keeps no result of a compile that a plugin made throw, as
  upstream: the next compile of the candidate throws again.
- On Windows, `NODE_PATH` with paths of Windows
  (`C:\app\deps;C:\app\_build\dev`, as Node.js reads it) finds the
  packages. Cosmopolitan changes such a variable at the start of the
  program to `/C/app/deps:/C/app/_build/dev`, and the program then
  found no directory: an `@import` from `NODE_PATH` failed (the Phoenix
  project with `phoenix-colocated`). The cases with `env.txt` now also
  run on Windows.
- On Windows, a path of Windows in `--input`, `--output`, `--cwd` and
  `--map` is absolute (`C:\dir\a.css`, `C:/dir/a.css`), as in Node.js.
  Before, `-o C:/dir/out.css` for a file that was not there yet went
  below the current directory, and the write failed.
- The text of an I/O error no longer stops the program with the panic
  `strerror_r failure`. The standard library of Rust for Linux targets
  expects the `strerror_r()` of XSI, and the `__xpg_strerror_r()` of
  Cosmopolitan gives a pointer: the result was negative when bit 31 of
  the address of the buffer was set (on Windows on ARM64).
- The Rust crate has the class list of the editor tools
  (`DesignSystem::get_class_list`), the completions of the variants, and
  `DesignSystem::canonicalize_candidates`, as `getClassList`,
  `variants.getCompletions` and `canonicalizeCandidates` of Tailwind CSS.

## 0.5.0 - 2026-11-18

The npm package works in the browser, as the Play CDN of Tailwind CSS,
with the program for a browser (`tailwind-browser.wasm`): the input CSS
can be a file, the plugins run in the JavaScript engine of the browser,
and the new CSS is lowered. Also the fixes of five issues: deep nesting,
a way to stop a build of the NIF, macOS 27 on arm64 (the APE loader and
the NIF object), and the input file as a source as 4.3.1 and older.

### Added

- The npm package works in the browser. On a CDN, its default file works
  as the Play CDN of Tailwind CSS:
  `<script src="https://cdn.jsdelivr.net/npm/tailwind.com@0.5"></script>`
  builds the CSS of the page, and builds again when its classes change.
  The input CSS can be a file,
  `<link rel="stylesheet" type="text/tailwindcss" href="/assets/app.css">`
  (with the files of its `@import`, and of its plugins), so a page goes
  to a build on the disk with a small change. A change of a file on the
  server builds again. It can also be a
  `<style type="text/tailwindcss">`, as for the Play CDN. The CSS is the
  same as the output of a build of the same files, or as the CSS of
  `@tailwindcss/browser`. The plugins in the program work. In a bundler
  or a Web Worker, the condition `browser` of `package.json` gives
  `runWasm` with the files in memory. Vite and webpack copy the program
  and the JavaScript files of the plugins; for esbuild, the option
  `runtime` gives a copy of `runtime/`. The WASI host of the site is now
  `js/wasi.mjs`.
- The page does not show with no style. The first build waits for the
  end of the HTML, and the page stays hidden until its first CSS (at
  most 3 seconds). The last CSS of each page stays in `localStorage`, so
  the next load is styled at once. The downloads start at once. With a
  network of 20 Mbps, the first visit shows the styled page in about
  0.6 s (0.8 s with the typography plugin).
- `tailwind-browser.wasm`: the program for a browser, with no Lightning
  CSS and no QuickJS, 0.80 MB with brotli (`tailwind.wasm` is 1.78 MB).
  The release has the two programs. The condition `browser` of the npm
  package gives it, and the page script uses it. It lowers the new CSS
  (`@function`, `@mixin`, `if()`, `@when`, the sibling functions and the
  math functions) with `--optimize`, and the page script gives
  `--optimize`. Its plugins of `@plugin` and `@config` run in the
  JavaScript engine of the host, with JS Promise Integration
  (`js/engine.mjs`): in a page (a hidden iframe for each build), and in
  Node.js 24 or later (a context of `node:vm`, through `runWasm` with
  `browserWasmPath`). The npm package has the plugin layer, the
  TypeScript transform and the three plugins as files in `runtime/`. The
  101 recorded cases with JavaScript give the output of the official
  program in Chromium. `--minify` gives an error: the option `wasm` of
  `runWasm` can give `tailwind.wasm`. The plugin layer has
  `__tw_compat_async`, and the TypeScript transform can also change an
  ES module to CommonJS.
- The Cargo features `program` (the program with no optimizer and no
  JavaScript engine), `lower` (the lowering of the new CSS with no
  Lightning CSS), `optimize` (`lower` and Lightning CSS) and `host-js`:
  `cli` is `program`, `optimize` and `js`. `tailwind-browser.wasm` has
  `program`, `lower` and `host-js`.
- The NIF stops a build, not only a watch. A build stops when the
  calling process ends (as a watch already did), or at the end of the
  time of the new option `timeout` of `tailwind_nif:run/2` and
  `tailwind_nif:run/4`: the result is then `timeout`. The compiler, the
  program and the JavaScript engine of the plugins check the stop, so
  the thread ends soon and frees its memory, also for a plugin with an
  endless loop. After the stop, the process gets no more messages of the
  run (`docs/NIF.md`, "Stop a run", #26).

### Fixed

- As Tailwind CSS 4.0.0 to 4.3.1, the program does not scan its input
  file when no source of the stylesheet has it, as the official program
  of these versions. Before, `var(--x)` in the input file kept the theme
  variable `--x` in the output, also when only the value of a theme
  variable with no use had it. The official program scans its input
  file from 4.3.2: the new switch `INPUT_FILE_IS_A_SOURCE`. The output
  of 4.3.2 to 4.3.5 does not change (#29).
- The shell header of `tailwind.com` runs only an APE loader with the
  contents of its own loaders: `$TMPDIR/.ape-1.10-HASH` (or
  `~/.ape-1.10-HASH`), with the SHA-256 of the loaders of the file.
  Before, it ran each file at `$TMPDIR/.ape-1.10`, also the different
  loader of an other APE program (BEAM.com has a patch in its loader).
  On macOS 27 arm64 that loader stopped the program with "the fixed
  addresses of the program are in use" (#28). `scripts/ape_loader.sh`
  changes the header, and `tests/ape_loader.sh` checks it.
- The aarch64 NIF object (`libtailwind_nif.aarch64.o`) has no
  PC-relative reference to `beam.com`: its C files use the large code
  model. A `beam.com` with the new loader of BEAM.com then loads it far
  from its program when no memory near the program is free. On macOS 27
  arm64, the load failed with "no free memory near the program for
  9764864 bytes" (#27). An older `beam.com` loads the object as before.
- A stylesheet that nests too deep does not overflow the stack. Before,
  the program stopped with a crash (SIGSEGV), and the NIF stopped the
  Erlang VM. Now the program gives the error of the official program,
  `RangeError: Maximum call stack size exceeded`, for more than 2,000
  nested rules or more than 10,000 nested functions in a value or a
  selector. The official program (Node.js 22) gives this error for 1,737
  nested rules. A deep `var()` works, as in the official program. The
  program and the NIF run on a thread with a stack of 256 MiB. The
  script engine gives the same error: QuickJS says `InternalError: stack
  overflow`, and the program gives the text of V8 (#25).
- `--minify` and `--optimize` with an input deeper than 10,000 levels:
  Lightning CSS gives its warning "Overflowed the maximum nesting depth"
  for a declaration, as for the official program, and a selector or an
  at-rule is an error. Before, the program stopped with a crash, as the
  official program does for a deep `calc()`. The lowering of `if()`,
  `@function` and the math functions does not change a value with more
  than 500 nested functions: Lightning CSS gives its warning for it, as
  for the official program.

## 0.4.0 - 2026-11-17

The optimizer lowers new CSS (functions, mixins, `if()`, `@when`, the
sibling functions and more math functions) for the browsers of Tailwind
CSS, and `mix format` sorts the classes of HEEx templates.

### Added

- The optimizer (`--minify` and `--optimize`) lowers CSS functions and
  mixins (`@function`, `@mixin` and `@apply --name`) for the browsers of
  Tailwind CSS, before Lightning CSS, which does not know them yet. The
  output with no optimizer does not change. See `docs/MIXINS.md`.
  A Phoenix project adds `--optimize` to the arguments of its profile,
  so the watcher in development lowers them too.
- The optimizer also lowers the conditions `if()` (with `media()`,
  `supports()`, and `style()` of a parameter in a function), and the
  rules `@when` and `@else`, to `@media` and `@supports` rules.
- The optimizer also lowers `sibling-index()` and `sibling-count()`, with
  64 rules `:nth-child()` (and 64 rules `:nth-last-child()`) for up to
  1,024 siblings.
- The optimizer also lowers `round()`, `mod()`, `rem()`, `pow()`, `abs()`
  and `sign()` with `var()`, for Chrome 111 to 137: Lightning CSS only
  computes them with fixed values. A rule `@supports` keeps the native
  functions for the browsers that have them.
- The optimizer also lowers `sqrt()`, `hypot()`, `pow()` with a half
  exponent, and `progress()`, with the functions of trigonometry that
  Chrome 111 has. `progress()` with fixed values is a number at build
  time.
- `mix format` sorts the classes of HEEx templates (`.heex` files and
  `~H`), as the official Prettier plugin of Tailwind CSS does, with the
  theme, plugins and version of the project: the plugin
  `Tailwind.Formatter`, before `Phoenix.LiveView.HTMLFormatter`. The
  order comes from a normal build of the profile, so the program has no
  new option. See `docs/FORMATTER.md`.
- The library crate has the order of classes of a design system:
  `DesignSystem::get_class_order`, as `getClassOrder` of Tailwind CSS.


### Fixed

- `@apply --m(a, b)`, a mixin with a space in its arguments, is a mixin.
  Before, as in Tailwind CSS, it was the error "You cannot use `@apply`
  with both mixins and utilities". This is a fix of this program: see
  "Fixes" in `docs/COMPATIBILITY.md`.
- `@contents;` stays in the body of a mixin. Before, as in Tailwind CSS,
  the last pass of the compiler removed it, as an at-rule with no body.
  This is also a fix of this program.
- A quoted string in an arbitrary value keeps its text:
  `content-['(min(1,2))']` gives `'(min(1,2))'`. Before, as in Tailwind
  CSS, the spaces around math operators went into the string too
  (`'(min(1, 2))'`). This is also a fix of this program.

## 0.3.0 - 2026-11-13

The program in the Erlang VM, as a NIF (with native NIF objects for
BEAM.com in each release), and builds of about half the time of before.

### Fixed

- A list of paths in the `env` of a profile (the `NODE_PATH` of a new
  Phoenix project) becomes one value with the path separator of the
  system, as the Hex package `tailwind` does: `;` on Windows (also in
  `beam.com`, where `os:type()` is `{unix, windows}`), else `:`. Before,
  `mix assets.deploy` stopped with an error of `open_port/2`.
- `mix tailwind.install`, and the install of `install_and_run/2`, write
  `tailwind.com` to the priv directory of the application `tailwind`
  (`install_path/0`), not to `_build/`. A release then has the file, and
  a program can build CSS at run time (in BEAM.com, from `/zip`).
  `bin_path/0` still finds a file in `_build/`.
- The start of the application does not check the version of
  `tailwind.com` or of the NIF: the first run does. A program that builds
  no CSS loads no NIF and runs no program.

### Added

- `tailwind::scanner`: the scanner of Tailwind CSS, for a program that
  finds the candidates of a project.
- The NIF: the program in the Erlang VM, with no process and no
  download (the crate `native/nif` and the module `tailwind_nif`,
  `docs/NIF.md`). When a builder puts the NIF in `priv/native`,
  `tailwind:run/2` and `Tailwind.run/2` use it, and the project does not
  change. The configuration `nif` selects the NIF or the file.
- The native NIF objects for BEAM.com: `libtailwind_nif.x86_64.o` and
  `libtailwind_nif.aarch64.o` with each release (`make nif`,
  `scripts/nif.sh`). `beam.com` loads them with no compiler, and they
  have each version of Tailwind CSS 4: the store of the packages is in
  the objects (`TAILWIND_COM_EMBED_PACKAGES`). CI loads them in
  `beam.com` on x86_64 and aarch64 (`tests/nif_object.erl`).
- `tailwind.com` in the priv directory of the application `tailwind` is
  the default path when the configuration has no `path`, and a path in
  `/zip` (the zip of a program of BEAM.com) starts with no shell.
- Each release has the file `SOURCE` (`git URL commit=SHA tag=TAG`): the
  package of its NIF objects, for the directory of NIF files of a custom
  build of BEAM.com (`docs/NIF.md`).
- `tailwind::cli::run_with`: the program as a part of another program,
  with its own working directory, environment, output and stop.

### Changed

- A build with no `--watch` does not free the compiler at its end: the
  system frees the memory of the process. A build of a large project
  (1000 files, about 5600 classes) takes 28% less time. A watch, and a run
  of `run_with` (the NIF), free the compiler as before.
- The program `tailwind` of `cargo build` uses mimalloc 2 as its
  allocator (the feature `mimalloc`, a default feature): a build spends
  about a third of its time in `malloc` and `free`. A large build takes
  about 25% less time, and its peak memory is 91 MB, not 75 MB. The
  library does not set an allocator, and `wasm32-wasip1` does not use
  mimalloc.
- The file `tailwind.com` uses mimalloc 2 too (the feature
  `ape-mimalloc`): `scripts/build.sh` compiles it with cosmocc, from the C
  source of the crate `libmimalloc-sys` of `Cargo.lock`. With the change
  above, a large build takes 124 ms, not 232 ms, and the peak memory does
  not change. The file is 370 KB larger. The native NIF objects keep the
  allocator of `beam.com`.
- The maps of the compiler use FxHash (the crate `rustc-hash`, which the
  scanner uses too), not the SipHash of `std` (`src/hash.rs`). A large
  build has 7% fewer instructions.
- A build with no `--watch` takes the compiled nodes of each candidate
  out of the cache of the compiler, with no copy
  (`DesignSystem::set_keep_compiled`). A watch keeps the cache for its
  next build, as before. The sort of the rules sorts their indexes, not
  the rules. A large build has 7% fewer instructions. With the changes
  above, a large build of the program of `cargo build` takes 83 ms, not
  189 ms.
- The optimizer keeps the `color-mix(…)` fallback of each value for its
  run: in a large project, many declarations have the same value. A large
  build has 4% fewer instructions.
- The scanner of Tailwind CSS is a copy in the repository
  (`native/scanner`), not a dependency on the git repository of Tailwind
  CSS: three crates with no change in their code, and manifests of ours
  with the names `tailwind-scanner`,
  `tailwind-classification-macros` and `tailwind-ignore`.
  crates.io takes a crate only when each dependency is on crates.io.
  `scripts/scanner.sh` makes the copy, and CI compares it with the tag of
  Tailwind CSS and runs its tests.
- The crate of the compiler, `tailwind`, is ready for crates.io. Its
  README is the documentation of the crate, with examples that
  `cargo test` runs.
- The C code (QuickJS and the code for Cosmopolitan) is in
  `native/tailwind/c_src`, in the crate: a crate of crates.io builds only
  from its own files.
- CI checks that crates.io takes the four crates
  (`cargo publish --dry-run`), and the release job publishes them when the
  repository has the secret `CARGO_REGISTRY_TOKEN`.

## 0.2.0 - 2026-11-12

Each version of Tailwind CSS 4, from 4.0.0 to 4.3.5, in one file.

### Added

- A second engine, the script engine: the official compiler of the npm
  package `tailwindcss` of a version (`dist/lib.js`), with no change, in
  the QuickJS of the file. The Rust compiler (the native engine) stays
  the default engine.
- `tailwind.com` has the package of each stable version of Tailwind
  CSS 4, from 4.0.0 to 4.3.5 (48 versions), in its ZIP directory
  `tailwindcss/`: an APE file is also a ZIP file. The file has the
  newest package in full, and each older version as a patch file with
  the differences from the next newer version (`tools/twpatch` makes
  them). All 48 versions are 0.37 MB of the file.
- `TAILWINDCSS_VERSION` selects the version, `TAILWIND_COM_ENGINE` the
  engine (`native` or `script`), and `TAILWIND_COM_PACKAGES` a
  directory with more packages. `--version` shows the selection.
- The file `PACKAGES` lists the versions with the SHA-256 of each
  package. `scripts/packages.sh` gets the packages, and `--record` adds
  a version. A new version of Tailwind CSS needs one line in
  `PACKAGES`, and no change of the code.
- The Erlang and Elixir modules give `version` of the configuration to
  the program, so each version of Tailwind CSS 4 works in a Phoenix
  project (for example `"4.3.0"` of Phoenix 1.8.9). The default URL of
  the download has the version of this package (`$program`).
- For the script engine, the JavaScript runtime has the sort algorithm
  of V8 and `Intl.ListFormat` for English, so that the compiler gives
  the same output as in Node.js. A plugin gets them too.
- With the script engine, a plugin or a config can load the module
  `tailwindcss` itself.
- The Rust compiler can compile as an older version: a behavior that
  changed in a release is a switch (`src/switches.rs`). It has the 195
  switches of 4.0.1 to 4.3.5, so each version from 4.0.0 to 4.3.5 uses
  the Rust compiler.
  `docs/SWITCHES.md` has the procedure, and the list of the changes of
  Tailwind CSS for each release.
- The site on GitHub Pages (`site/`, `docs/SITE.md`): `tailwind.wasm` in
  the browser, with each version. It shows the markup, the input CSS,
  the output CSS and a preview. It compares two versions, or the Rust
  compiler with the official compiler of one version, and opens the
  recorded case of each switch. A WASI host in JavaScript
  (`site/wasi.mjs`) runs the program with a file system in memory. The
  site deploys from `main`, and a viewer can also select the
  `tailwind.wasm` of a release.
- The program has the plugin layer of Tailwind CSS (the JavaScript for
  `@plugin` and `@config`) of each version that the Rust compiler
  serves, made from the source of that version with no change
  (`scripts/compat.sh`). An older version is a patch file in the program
  (170 KB in all). So a stylesheet with plugins as an older version uses
  the Rust compiler too: a new Phoenix project has Tailwind CSS 4.3.3.
  `tests/fuzz/compare.mjs` compares given cases with the official
  compiler of a version.
- `docs/VERSIONS.md`.
- Tests of the script engine: the 150 recorded projects with the
  package of 4.3.5, each version of `PACKAGES` on each system
  (`tests/versions.sh`), the sort and `Intl.ListFormat` against V8
  (`tests/v8.mjs`), and the fuzzer against the official compiler of
  five versions in Node.js.
- `tests/bench/versions.mjs`: the speed of each engine for older
  versions of Tailwind CSS (`docs/BENCHMARKS.md`).

### Changed

- The version of tailwind.com is not paired with a version of Tailwind
  CSS: one file has each version. The Erlang and Elixir modules and the
  npm package download from the release of their own version. A release
  does not make a second release with the version of Tailwind CSS (for
  example `v4.3.5`) any more. The release `v4.3.5` keeps the files of
  0.1.0 for the modules of 0.1.0.
- `version:` in the configuration of the Hex package can be each
  version of Tailwind CSS 4 from 4.0.0 to 4.3.5. Before, it was only
  `4.3.5`.
- `Intl.ListFormat` for English works in plugins.

### Fixed

- The order of rules with variants could be different from the official
  program in a project with a JavaScript config that has `screens` with
  `min` and `max`: the sort of the variants now uses the algorithm of
  V8. The fuzzer in CI found it.

### Known limits

- For another version than 4.3.5, the scanner and the optimizer are the
  code of this program (the versions of 4.3.5). With `--minify` or
  `--optimize`, the text can be different from the official program of
  that version in small details. `--map` needs Tailwind CSS 4.1.6 or
  later.
- The script engine is slower than the native engine: about 80 ms in
  place of 12 ms for a Phoenix project, and about 1.45 s in place of
  0.22 s for a project with 5600 different classes. With no setting, it
  is only for a version that is newer than the port.
- Tailwind CSS 3 does not work.

## 0.1.0 - 2026-11-11

The first version, with Tailwind CSS 4.3.5.

### Added

#### The compiler

- A Tailwind CSS 4 compiler in Rust that follows Tailwind CSS 4.3.5 file
  by file:
  - the CSS parser and printer;
  - the theme;
  - the candidate, value and selector parsers;
  - all utilities and variants;
  - `@utility`, `@apply`, `@import`, `@source`, `@theme`, `@variant`
    and `@custom-variant`;
  - the compatibility layer;
  - the last pass on the tree.
- The scanner of source files is the Rust crate of Tailwind CSS
  (`tailwindcss-oxide`). `--minify` and `--optimize` use Lightning CSS
  with the options of the official program.
- Source maps: the locations of the parser, and the map of the compiler
  and of the optimizer.
- JavaScript plugins and configs (`@plugin`, `@config`) with QuickJS
  (a git submodule of the official QuickJS) and the plugin layer of
  Tailwind CSS:
  - CommonJS, ES modules, JSON, and TypeScript (the types are removed
    with Sucrase);
  - `require` and `import` with `node_modules`, `exports`, `imports`
    and `NODE_PATH`;
  - a part of Node.js;
  - `@tailwindcss/forms`, `@tailwindcss/typography` and
    `@tailwindcss/aspect-ratio` in the file, as in the standalone
    program.
- An engine error has the V8 text of the official program for the
  common errors.

#### The programs

- `tailwind.com`: one Actually Portable Executable (Cosmopolitan Libc)
  for Linux, macOS, Windows, FreeBSD, NetBSD and OpenBSD, on x86_64 and
  aarch64. It has the options of the official `tailwindcss` program:
  `--input`, `--output`, `--watch`, `--poll`, `--minify`, `--optimize`,
  `--map`, `--cwd` and `--silent`.
- In `tailwind.com`, `--watch` uses the file events of each system:
  inotify, kqueue and `ReadDirectoryChangesW`. It also has an interval for the changes that
  have no event. The end of stdin stops the watch, and
  `--watch=always` keeps it.
- `tailwind.wasm`: the same program for WASI (`wasm32-wasip1`), with
  JavaScript plugins.

#### The packages

- The Erlang and Elixir modules (`tailwind`, `Tailwind`, and the tasks
  `mix tailwind` and `mix tailwind.install`). They replace the Hex
  package `tailwind` in a Phoenix project, with the same configuration.
- The npm package `tailwind.com`:
  - `npx tailwind.com` downloads the file of its release and checks
    its SHA-256;
  - `run` and `runWasm` let a program in Node.js run the compiler;
  - `runWasm` runs it in the same process.
- The release:
  - a tag for the package version, and a tag that moves for the
    Tailwind CSS version;
  - the npm package, also on GitHub Packages as
    `@sntran/tailwind.com`.

#### The tests and the tools

- The tests compare the output with the recorded output of the official
  compiler and programs:
  - the unit tests of Tailwind CSS;
  - 75,082 candidates;
  - source maps;
  - 20 projects of the command line program, 29 projects with `--map`,
    and 100 projects with JavaScript plugins (two Phoenix 1.8 layouts
    with daisyUI and heroicons).
  `docs/COMPATIBILITY.md` has the results.
- Property tests of the full compiler, and a TLA+ model of the watch
  (`specs/Watch.tla`) that TLC checks in CI.
- CI on Linux (x86_64 and aarch64), macOS (arm64 and x86_64), Windows,
  FreeBSD, NetBSD and OpenBSD 7.3. CI also checks the official
  standalone program against the records.
- A live differential fuzzer (`tests/fuzz/`). It compares the compiler
  with the official Tailwind CSS on random stylesheets, classes,
  projects, plugins and configs, and also on real plugins. It runs for
  each push and each night. The cases that it found stay in
  `tests/upstream/fuzz-found.jsonl`.
- Benchmarks against the official npm CLI and standalone program
  (`tests/bench/`, `docs/BENCHMARKS.md`), in CI on Linux and macOS.
- `scripts/sync-upstream.sh` and a weekly workflow for a new version of
  Tailwind CSS.
- Remote SSH to a CI runner (also a BSD VM), with a bridge in Rust
  (`tools/ws-proxy`), to test on Windows and the BSDs.

### Fixed

These faults were found and fixed before this first version:

- The watch could build from an input file that a program was still
  writing (a shell redirect empties the file first). The output was
  then wrong for a short time, and the scan of a FIFO in the directory
  did not end. The watch now waits until the input stays the same for
  10 ms.
- An interrupted read of stdin stopped the watch.
- On an error, daisyUI printed its name two times: the second compile
  for the position of a syntax error ran the plugins again.

### Known limits

- `version:` in the configuration of the Hex package must be `4.3.5`.
  There is no release for other versions of Tailwind CSS.
- `canonicalize`, the second command of the official program, is not
  there.
- The other modules of Node.js (`crypto`, `stream`, ...), `Intl`,
  `Temporal`, and `.tsx` files do not work in plugins.
- NetBSD and OpenBSD need the APE loader of cosmocc. Cosmopolitan
  supports OpenBSD 7.3 or earlier.
- Node.js 22.23 can stop with SIGSEGV when `tailwind.wasm` minifies a
  large output. Use Node.js 24 or later for `runWasm`.

See `docs/COMPATIBILITY.md` and `docs/ROADMAP.md`.
