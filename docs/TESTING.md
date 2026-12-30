# Tests

```sh
make test          # all the tests
```

## The compiler against Tailwind CSS

`cargo test` runs the tests of the crate. The largest part replays the
record of the official compiler in `tests/upstream` (see
[`tests/upstream/README.md`](../tests/upstream/README.md) for the files
and for the tools that make them again). The tests need no Node.js.

| Test file | What it compares |
|---|---|
| `tests/suite.rs` | Each `compile` call of the unit tests of Tailwind CSS: the output, or the error message; the features, the sources and the root. Then all the recorded candidates in one build, and `@import "tailwindcss"` with real-world classes. |
| `tests/plugin_suite.rs` | The 296 `compile` calls of the unit tests of Tailwind CSS that load a JavaScript plugin or config, with each module as source text (`plugin-suite.jsonl.gz`): the CSS of each build, the error message, the features and the sources. |
| `tests/js_plugins.rs` | `@plugin` and `@config` with a file system in memory: CommonJS and ES modules, TypeScript modules, `require` and `import` between them, cycles, JSON, packages, `imports` of a `package.json`, `import()` in a CommonJS file, the modules of the program, the three plugins in the program, `fs` and `path`, the errors and their `cause` chain, an exception in a build. The JSON of 10,983 candidates against `parseCandidate` of Tailwind CSS. The Rust code and the JavaScript code for `theme(…)` and the legacy utilities give the same output. |
| `tests/node_api.rs` | The parts of Node.js that a module gets, against the record of Node.js 22 (`tests/fixtures/node_api.json`): 174 values for `Buffer`, `URL`, `URLSearchParams`, `TextEncoder`, `TextDecoder`, the timers, `structuredClone`, `process`, `os`, `url`, `util`, `assert`, `fs`, `module`, `crypto`, `events`, `stream`, `string_decoder`, `zlib`. An error that no code catches stops the build. The error of a function that is not there. The resolver against `require.resolve` and `import.meta.resolve` of Node.js: 80 names, each one for `require` and for `import`. The three rules: each call that writes a file, opens a connection or starts a process throws the error of its rule. `import.meta`, the timers at the end of a module, and the format of `console.log`. |
| `tests/nesting.rs` | The limits of nesting (`src/nesting.rs`): the error of the official program for 2,001 nested rules and for a value with 10,001 nested functions, no stack overflow for 200,000 levels, a `var()` in `var()` 200,000 times as in the official program, and the input of Lightning CSS deeper than 10,000 levels: the warning of Lightning CSS for a declaration, an error for a selector or an at-rule. |
| `tests/warnings.rs`, `tests/optimize_warnings.rs` | The warnings for `--value(…)` of `@utility`. The warnings of the optimizer against the record of the official program (`tests/fixtures/optimize_warnings.json`): the code and the exact text with its color codes, for 13 inputs, plain and minified. |
| `tests/nodes.rs` | For each of 75,082 candidates: the rules before the last pass, the order of their properties and the count of declarations. |
| `tests/css_utility.rs` | `@utility`: 222 stylesheets with 35,044 candidates. |
| `tests/variants.rs` | The variants: the cases of `variants.test.ts`, `@variant`, `@slot`, and the sort order of 345 variants. |
| `tests/optimize.rs` | The last pass: 937 cases of nesting and 802 cases of the full pass, as trees. |
| `tests/css_parser.rs`, `tests/to_css.rs`, `tests/walk.rs` | The cases of `css-parser.test.ts`, `ast.test.ts` and `walk.test.ts`. |
| `tests/source_maps.rs` | The source maps of 317 stylesheets (`source-maps.jsonl.gz`): the locations of the parser, the decoded map, its JSON text, and the code and the map of the optimizer, plain and minified. The messages of 23 syntax errors with their positions. The cases of `translation-map.test.ts`. The cases of `line-table.test.ts` and of the test of `@tailwindcss/node` are unit tests in `src/source_maps/line_table.rs` and `src/cli/source_maps.rs`. The records have the six `compile` calls of `source-map.test.ts`. |
| `tests/value_parser.rs`, `tests/selector_parser.rs`, `tests/attribute_selector_parser.rs`, `tests/utils.rs` | The cases of the test files of Tailwind CSS for these modules. |
| `tests/canonicalize.rs` | The canonical form of candidates: each of the 1,914 calls of `canonicalizeCandidates` in the unit tests of `canonicalize-candidates.ts`, in their sequence and with the same design system (76 design systems, 4 with a plugin), against the record of the official code (`tests/fixtures/canonicalize.json.gz`, from `tests/upstream/tools/gen-canonicalize.mjs`). Run it with `--release`: the debug build takes about 2 minutes. |
| `tests/canonicalize_versions.rs` | The canonical form as five versions of Tailwind CSS from 4.0.0, for 400 lists of classes: each class of a result is a class of the version or of the input, and the result has the same declarations as the input (the same signature). A replacement with a utility that the version does not have is not made (`start-4` before 4.2.0). |
| `tests/class_list.rs` | The class list of the editor tools (`getClassList`) and the completions of the variants, in the same order, for 7 stylesheets: the default theme, a prefix, a custom theme, `@utility` with `--value(…)` and `--modifier(…)`, a local plugin with `matchUtilities` and `matchVariant`, and the plugins typography and forms (`tests/fixtures/class_list.json.gz`, from `gen-class-list.mjs`). |
| `tests/print_candidate.rs` | `printCandidate` and `printVariant` for each reading of 10,847 candidates and 215 variants, with no prefix and with a prefix (`print_candidate.json.gz`, from `gen-print-candidate.mjs`). |
| `tests/fold.rs`, `tests/locale_compare.rs` | The constant fold of values (with no `rem`, with `rem: 16`, and with no change of units), the order of the operands of `calc()`, and the expansion of shorthand declarations, for 5,624 values and 792 declarations of the official code (`fold.json.gz`, from `gen-fold.mjs`, which bundles the TypeScript source). `localeCompare` of Node.js for 40,000 pairs of texts (`locale_compare.json.gz`). |

Useful variables: `NODES_KIND`, `NODES_FILTER`, `NODES_SHOW`
(`tests/nodes.rs`), `SUITE_FILTER`, `SUITE_SHOW` (`tests/suite.rs`),
`MAPS_FILTER`, `MAPS_SHOW`, `MAPS_DUMP`, `MAPS_FILE`
(`tests/source_maps.rs`),
`PLUGIN_SUITE_ONLY` (a part of a test name, `tests/plugin_suite.rs`).

The upstream tests of the source maps compare pictures of the mappings
(`visualize-source-map.ts`). The port has no such picture: the tests
compare the numbers of the mappings.

The unit tests of the crate (`cargo test --lib`) have the tests of the
JavaScript engine (`compat/js/engine.rs`: evaluate, call, exceptions
with their messages, the jobs of promises, the host function, ES
modules, the memory limit and the stack limit) and of the resolver of
modules (`compat/js/resolve.rs`).

The tests with JavaScript need the engine. In a build with no engine
(`--no-default-features`, or WASI with no wasi-sdk), they are not
compiled.

## Property tests

The crate uses `proptest`:

- `tests/properties.rs`, on the full compiler: the sequence of the
  candidates does not change the output; a repeated candidate changes
  nothing; two builds give the output of one build with all the
  candidates; the output is a fixed point of parse and print; no text
  makes the compiler panic, as a candidate or as a stylesheet.
- `tests/source_maps.rs`, with generated stylesheets and candidates:
  each mapping of a map is in the output and in its source; the
  generated positions are sorted; the JSON text has the same mappings
  as the decoded map; the CSS is the same with and without the source
  locations; a tree with locations is equal to the tree without them;
  the optimizer gives the same code with and without a map, and each
  mapping of its map is in the output and in a source.
- `tests/js_plugins.rs`: a tree is the same after the change to JSON
  and back, also through `JSON.parse` and `JSON.stringify` of the
  engine; text with any Unicode character is the same after a pass
  through the host function.
- In the test files of the parsers and of `utils`: no panic on any
  text; parse and print round trips; `segment` and join;
  `unescape(escape(x)) == x`; `compare` is a total order; the number
  functions of `utils/js.rs` round trip.

## The program

`tests/cli.sh PROGRAM` runs the program on 37 small projects, and
compares the output and the exit status with the record of the official
program (`tests/upstream/cli`): automatic source detection with
`.gitignore`, `source(none)`, `@source`, `@source not`,
`@source inline()`, imports, `@theme`, `@utility`, `@variant`, `@apply`,
`@reference`, the functions, a prefix, `--minify`, `--optimize`, `--cwd`,
a Phoenix project, three errors (one for 2,001 nested rules), four
projects with warnings (the optimizer with one warning, with three, and
with two values deeper than the limit of Lightning CSS, and
`--value(…)` of `@utility`), and the CSS variables of the input file as
4.3.5 and as 4.3.1 (`INPUT_FILE_IS_A_SOURCE` of [`SWITCHES.md`](SWITCHES.md)).
The 13 cases `canonicalize-*` are for the command `canonicalize`: lists
as arguments and on the standard input, `--stream`, the formats `text`,
`json` and `jsonl`, an empty stream, an invalid format, a theme with a
prefix, and 400 random lists of classes, also as 4.3.2 and as 4.3.4
against the official program of those versions.

A case can have more files than the output and the exit status:

| File | What |
|---|---|
| `stderr.txt` | For an error: each line of the message of the official program must be in the error output. |
| `stderr-contains.txt` | With the exit status 0: the warning lines of the official program, with no color codes. Each line must be in the error output. With an error: the lines that must be there, for a message that another JavaScript engine cannot repeat. |
| `env.txt` | The environment variables for the program, one `NAME=VALUE` for each line. `<project>` is the path of the project. On Windows, `NODE_PATH` gets the form of Windows (paths of Windows, with `;`). With `TAILWINDCSS_VERSION`, the record comes from the official program of that version, and the case is skipped when the program does not have that version (a program of `cargo build` with no `TAILWIND_COM_PACKAGES`). |
| `project.txt` | In place of `project/`: the name of another case. The two cases use one project. |
| `standalone.txt` | The record comes from the npm program with the module rules of the standalone program: see `tests/standalone.sh` below.

CI runs the cases with `tailwind.com` on Linux and macOS (x86_64 and
aarch64), on Windows (x86_64, and ARM64: `windows-11-arm`), and in a VM
on FreeBSD, NetBSD and OpenBSD 7.3 (x86_64). On Windows on ARM64, the
x86_64 half starts the aarch64 half as native code
([`INTERNALS.md`](INTERNALS.md), "Windows on ARM64").
`tests/arch.sh PROGRAM ARCH` checks that the program runs the code for
the CPU of the system: a plugin puts `process.arch` into the CSS. The
job `systems` runs it on each system, with `arm64` on each ARM64
runner.

`tests/starts.sh PROGRAM [COUNT]` starts the program COUNT times (default
2000), one after the other, on the Phoenix project with daisyUI: the
shell header, the APE loader, the scanner and the plugins. A start fails
when its status is not 0, when it takes more than 60 s (the test stops
it), when its CSS is not the CSS of the first start, or when it writes an
unexpected message. The job `starts` runs it on macOS 26 and macOS 27 on
arm64, and on Windows 11 on ARM64. There, a loader maps the aarch64
half at its fixed addresses. BEAM.com saw faults there (C51, C57 and
C58 of its `docs/UPSTREAM.md`), and the loaders of the `cosmocc` of
sntran/cosmopolitan have its fixes. With the loader of the official
`cosmocc` 4.0.2, the first measurement gave 2000 starts with no failure
on each system: macOS 26.7.2 and 27.0.1 on arm64 (134 ms and 143 ms on
average), and macOS 15.7.9 on x86_64 (257 ms, a system with no such
loader). The job `systems` also runs on macOS 27 (`xcode-27`).

On `windows-11-arm`, the job `starts` also starts 500 times a copy of
the file with another name for the loader in its ZIP: that copy runs in
the x64 emulation. This tests the path of the emulation when the loader
cannot run, and gives a comparison. On the same runner (an SSH session,
40 starts of each), a start took 479 ms with the aarch64 half and
726 ms in the emulation; a small build took 116 ms and 189 ms;
`--version` took 104 ms and 84 ms. The aarch64 half that the loader
starts directly gives `--version` in 60 ms, and a program that does
nothing takes 52 ms there: the start through the x86_64 half costs
about 44 ms.

In CI, with the loaders of the `cosmocc` of sntran/cosmopolitan, the
job gave 2000 starts with no failure on each system: Windows 11 on ARM64
(511 ms on average, and 754 ms for 500 starts in the emulation), and
macOS 26.7.2 and 27.0.1 on arm64 (128 ms and 147 ms on average).

`TAILWIND_RUN` in the environment is a program that starts `PROGRAM`,
with an absolute path, for `tests/cli.sh` and `tests/watch.sh`: the APE
loader of cosmocc (`ape-x86_64.elf`) on NetBSD, where `sh` cannot start
an APE file. With no `TAILWIND_RUN`, `sh` starts a file with the name
`*.com` (on Windows, the file is a program).

`CASES=tests/upstream/cli-map sh tests/cli.sh PROGRAM` runs the 29
projects of `tests/upstream/cli-map` for `--map`:
the map in the output and in a file (in the directory of the output and
in another one), with no `--output`, with `--cwd`, with `--minify` and
`--optimize` (with and without the replacement of `@media not (`), with
imports of more than one file, with stdin, with text that is not ASCII,
with a JavaScript plugin and a JavaScript config (6 projects), the
`--map=-` error, and syntax errors with their positions. For these
cases it compares the output file and the map file too. A map has the
path of the project, so the records have `/PROJECT` at its place, and
the test puts the same text into the output of the program (also into
a map that is in a comment as Base64 text; this needs the command
`base64`, or `openssl` where there is no such command). These cases do
not run on Windows.

`CASES=tests/upstream/cli-js sh tests/cli.sh PROGRAM` runs the 100
projects with JavaScript plugins and configs: each function of the
plugin API, config files (theme, `darkMode`, `prefix`, `important`,
`content`, presets), ES modules and CommonJS, TypeScript configs and
plugins (`.ts`, `.mts`, `.cts`, and a JavaScript config that imports
TypeScript files), `@tailwindcss/typography`, `@tailwindcss/forms`,
`tailwindcss-animate`, daisyUI, the three plugins in the program with
no `node_modules` directory, two Phoenix projects with heroicons and
daisyUI (the layout to Phoenix 1.8.5 with vendor files, and the layout
of Phoenix 1.8.9 with `deps/`, `NODE_PATH` and `phoenix-colocated`),
two configs with a warning, and 19 errors. For an error, each line of
the message of the official program must be in the error output. Two
cases (`error-plugin-syntax`, `error-ts-syntax`) have a message of the
JavaScript parser of the official program, which another engine cannot
repeat: their file `stderr-contains.txt` has the text that must be
there (the path of the file).

`sh tests/standalone.sh PROGRAM` is for the official standalone program
of Tailwind CSS, and not for this program. The records of the cases
with `standalone.txt` come from the npm program with a copy of the two
module rules of the standalone program
(`tests/upstream/tools/bun-interop.mjs`). The script runs the real
standalone program on these cases (10 cases: the Phoenix projects, the
daisyUI bundle, the plugins in the program), and a difference from the
record is an error with a diff. `sh tests/standalone.sh --download DIR`
gets `tailwindcss-linux-x64` of the release and checks its SHA-256
(`UPSTREAM`). The job `standalone` of CI does the two steps.

`tests/watch.sh PROGRAM [--poll=ms]` tests the watch: an edit of a
source file, a new file in a new directory, a file replaced by a
rename, an edit of the input (also in the source map: the watch runs
with `--map`), an error and its repair, an edit of a JavaScript plugin,
and the end of stdin (not on Windows: the shell there has no FIFO that
works). CI runs it with the file events of each system and with the
poll.

The test runs the watch with `TAILWIND_WATCH_DEBUG=1` (see "The watch"
in [`INTERNALS.md`](INTERNALS.md)), and prints the count of each line
of the watch. With `WATCH_EXPECT=events`, the watch must use the file
events of the system, must not go to the poll, and at least 3 builds
must start at an event. With `WATCH_EXPECT=poll`, the watch must poll.
CI sets `WATCH_EXPECT=events` on each system (Linux, macOS, Windows,
FreeBSD, NetBSD, OpenBSD), so events that do not work there fail the
job.

`sh tests/ape_loader.sh PROGRAM` tests the APE loader of the shell
header (`scripts/ape_loader.sh`, issue #28). The header must name
`.ape-1.10-HASH`, with the SHA-256 of the loaders of the file. With a
different loader at `$TMPDIR/.ape-1.10` and at an other hashed name,
the program must start with its own loader, extract it one time, and
use it at the next start. On Linux x86_64, `--assimilate` must still
give an ELF file that runs. CI runs it on Linux and macOS.

`node tests/wasi.mjs build/tailwind.wasm` runs the same cases with the
WASI program in Node.js, through `runWasm` of `js/node.mjs`, as a user
of the npm package runs it. `CASES` selects the directory of the cases,
as for `tests/cli.sh`. The project is the root directory there, so a
source of a map is `/app.css`. The cases with JavaScript (all of
`cli-js`, and 6 cases of `cli-map`) need a program from a build with
`WASI_SDK_PATH`. `<project>` in `env.txt` is the directory `/` there.

## The TLA+ models

`make tlc` checks the models of `specs/` with TLC (Java 11 or later; the
script downloads `tla2tools.jar` v1.7.4 and checks its SHA-256).

| Model | What it checks |
|---|---|
| `Watch.tla` | The watch: the output never comes from an input with an error; one error is printed two times at most; when the edits stop, the output becomes the build of the last input with all the candidates. |
| `Watch.wrong_order.cfg` | The same model with the stamp of a file recorded after the read. TLC must find the lost edit: this run must fail. |

TLC found a real error with this model. The first version of the watch
recorded the stamps of the files of a new compiler after it read them.
An edit between the read and the stamp was then lost.

The model takes one thing as given: the output of a compiler is a
function of its input and of the set of candidates, and the sequence of
the builds does not change it. The code must keep this as each version
of Tailwind CSS, also where a switch copies a fault of an old version
that keeps state between builds (the one cache of compiled candidates
before 4.1.12, the shared nodes of fixed values in 4.1.14). Two checks
hold it:

- The test `builds_in_a_sequence_give_the_result_of_one_build_as_each_version`
  (`tests/switches.rs`): for each recorded case and version, builds in
  two parts, one candidate at a time, and in the other direction give
  the result of one build. One case is the exception, and the official
  compiler does the same: before 4.3.4, two candidates that differ only
  in an empty second modifier (`group-hover/foo//bar:flex`,
  `group-hover/foo/:flex`) keep the sequence in which they came.
- The fuzzer: about one third of its compiler cases make two builds on
  one compiler, and the result must be that of the official compiler of
  the version (next section).

## The Erlang and Elixir modules

`mix test` (ExUnit, `tests/*_test.exs`) runs the program of
`TAILWIND_COM`, or `target/release/tailwind`: the configuration, the
version of the file, a build, the extra arguments, the exit status of an
error, the environment, the end of a watch with its process, the install
from a URL with the SHA-256 check, and the two Mix tasks.

## The npm package

`node --test tests/npm.mjs` tests `js/`: the cache directory, the URL of
the download, a download from a local server, the SHA-256 check, a
status that is not 200, a download that stops, the start of the file by
the shell, `run()`, the exit status of `npx tailwind.com`, and
`runWasm()` with the WebAssembly module.

## The live differential fuzzer

`tests/fuzz/fuzz.mjs` compares this compiler with the official Tailwind
CSS on new random input, live. The official side is the npm packages of
the version of `UPSTREAM` (`sh tests/fuzz/install.sh DIR` installs
them). Two kinds of cases:

- **compiler**: a random stylesheet (imports, `@theme`, `@utility`,
  `@custom-variant`, `@apply`, the functions, `@source inline()`, a
  prefix, `important`) and random candidates (the class list, the
  variants, arbitrary values, edge cases, and small random changes of
  them). `compile()` and `build()` of the npm package against
  `examples/fuzz_build.rs` of this crate. About one third of these cases
  make two builds on the one compiler, as the watch does when the
  source files get new candidates: some candidates, then the other
  ones. The result is the text of the second build.
- **project**: a directory with `app.css` and HTML, HEEx and JavaScript
  files with random classes. The official command line program against
  this program, with the same arguments (also `--minify` and
  `--optimize`). Both use the scanner of Tailwind CSS.

A part of the cases (35 percent; `--javascript P` changes it) also has
JavaScript (`tests/fuzz/plugins.mjs`):

- **real plugins**: `@tailwindcss/typography`, `@tailwindcss/forms` and
  `@tailwindcss/aspect-ratio` (in the program, as in the standalone
  program), `tailwindcss-animate`, and the daisyUI bundle of Phoenix,
  with and without options. Their classes come from the official class
  list.
- **random plugins**: source text from random calls of `addUtilities`,
  `matchUtilities` (values, types, modifiers, negative values),
  `addComponents`, `matchComponents`, `addVariant`, `matchVariant`,
  `addBase`, `theme()` and `config()`, as `plugin()`,
  `plugin.withOptions()` with options of the stylesheet, or a plain
  function, in CommonJS and ES modules.
- **random configs**: `@config` files with `theme.extend` (nested colors
  with `<alpha-value>`, spacing, font sizes with line heights, screens,
  keyframes and animations, radius, shadows, font families), a `theme`
  that replaces a key, `darkMode`, `important`, and inline plugins.

The official side runs the npm packages with the module rules of the
standalone program (`tests/fuzz/official.mjs`, as
`tests/upstream/tools/bun-interop.mjs`).

```sh
cargo build --release --bin tailwind --example fuzz_build
sh tests/fuzz/install.sh build/official
node tests/fuzz/fuzz.mjs --official build/official \
  --builder target/release/examples/fuzz_build --program target/release/tailwind \
  --seed 7 --cases 2000 --projects 60
```

A difference goes to `build/fuzz/failures.jsonl` with its reduced form:
the smallest part of the stylesheet and of the candidates that still
differs. The same seed gives the same cases. The workflow
`.github/workflows/fuzz.yml` runs the fuzzer for each push that changes
a file that the fuzzer tests (10 minutes): the compiler (`native/`,
`native/tailwind/c_src/`), the fuzzer, the records, `PACKAGES` or `UPSTREAM`. It also
runs each night (45 minutes) with no such condition. Each run has a new
seed, and keeps the failures as the artifact `fuzz`.

To keep a fixed failure fixed, add its reduced case (`css`,
`candidates`, and `official`, the official output) as one line to
`tests/upstream/fuzz-found.jsonl`. `tests/fuzz_found.rs` replays each
line. `node tests/fuzz/refresh.mjs DIR` records the official output of
each line again (the sync does it for a new version).

A fault made on purpose (a builder that changes the value of
`underline`) shows that the fuzzer finds a difference, and reduces a
case of 16 candidates to two lines of stylesheet.

The fuzzer in CI found a fault of the sort of the variants. Tailwind CSS
sorts them with a compare function that is not consistent (two
breakpoints of `screens` with `min` and `max` have no value, and each
one is "more" than the other one). Then the result depends on the sort
algorithm, and the Rust compiler did not have the algorithm of V8. With
few variants the results were the same; one case in about 3,000 with a
JavaScript config was different. `src/utils/v8_sort.rs` is now the
algorithm of V8 (as `js/sort.ts` for the script engine), and the sort
has an entry for each text that is not a variant, as upstream.
`tests/v8_sort.rs` replays 180 sorts that Node.js recorded
(`node tests/v8.mjs --record tests/upstream/v8-sort.jsonl`).

The fuzzer found two faults of the JavaScript support:

- The message of an error of the engine. QuickJS has other words than
  V8 for the same errors (`cannot convert to object` for
  `Cannot convert undefined or null to object`), and the official
  program prints the V8 text. The program now gives the V8 text for the
  common errors (`v8_message` in `src/compat/js/engine.rs`).
- On an error, the program compiled a second time for the position of a
  syntax error, and a plugin printed its message two times (daisyUI
  prints its name to stdout). Now only a syntax error compiles again,
  with no message of a plugin. The case `cli-js/error-daisyui-apply`
  keeps it fixed.

## The versions of Tailwind CSS and the script engine

The script engine runs the official compiler of a package in QuickJS
([`VERSIONS.md`](VERSIONS.md)). Its tests:

| Test | What it shows |
|---|---|
| `TAILWIND_COM_ENGINE=script sh tests/cli.sh PROGRAM`, also with `CASES` for `cli-js` and `cli-map` | With the package of the version of `UPSTREAM`, the script engine gives the records of the official program: the 150 projects, with plugins, errors and source maps. |
| `sh tests/versions.sh PROGRAM` | Each version of `PACKAGES` builds a project with a plugin with its own compiler; the two engines give the same output for the version of `UPSTREAM`; a version that is not there is an error. CI runs it with `tailwind.com` on each system, so each system reads the ZIP directory of the file. |
| `node tests/v8.mjs [CASES]` | The sort of the runtime makes the same calls of the compare function as V8 (Node.js), also for compare functions that are not consistent, and `Intl.ListFormat` gives the same text. |
| `FUZZ_ENGINE=script node tests/fuzz/fuzz.mjs ... --projects 0` | The fuzzer with the script engine as the builder: the official compiler of one version in QuickJS against the same compiler in Node.js. `sh tests/fuzz/install.sh DIR VERSION` installs the official packages of a version. The job `script` of `.github/workflows/fuzz.yml` runs it for 4.0.17, 4.1.18, 4.2.4, 4.3.0 and 4.3.5. |

The switches of the Rust compiler ([`SWITCHES.md`](SWITCHES.md)) have
`tests/upstream/switches.jsonl`: cases with the result of the official
compiler of the version before a change and of the version with it.
`cargo test --test switches` replays them, and
`node tests/fuzz/compare.mjs --record` writes the results. The fuzzer
with the official packages of an older version
(`sh tests/fuzz/install.sh DIR VERSION`) finds each behavior with no
switch: the Rust compiler compiles as the version of the package that it
compares with. The job `switches` of `.github/workflows/fuzz.yml` does
this for each older version that the Rust compiler serves (4.0.0 to
4.3.4). About one third of its cases have JavaScript plugins or
configs: they run the plugin layer of that version. Where an old
version gives output that is not valid CSS, and the Rust compiler gives
the result of the fixed version, the fuzzer knows the fault and prints
the number of such cases ("The rules" of [`SWITCHES.md`](SWITCHES.md)).

The plugin layer of each version has three checks: a unit test
(`compat/js/bundles.rs`: each version reads back, and names its
version), the job "test" of `.github/workflows/build.yml` (the files of
the repository are the files that `scripts/compat.sh` makes from the
source of Tailwind CSS), and `tests/versions.sh` (for each version of
the Rust compiler, the two engines give the same output for a project
with a plugin).

The patch files of the packages have three checks: the unit tests of
`src/patch.rs` (random texts with random changes must read back
the same), the tool `tools/twpatch` in each build (each version of the
store must read back as its package), and `tests/versions.sh` with
`tailwind.com` on each system.

A program of `cargo build` has no packages in its file. Get them with
`sh scripts/packages.sh build/packages` and set
`TAILWIND_COM_PACKAGES=build/packages`.

The fuzzer found one fault of the script engine: Tailwind CSS uses
`Intl.ListFormat` in an error message, and QuickJS has no `Intl`. The
first run of the recorded projects found the other one: the sort (see
"How the script engine stays the same as V8" in `VERSIONS.md`).

## The site

`tests/site/browser.mjs` runs `tailwind.wasm` in Chromium with the WASI
host of the site (`js/wasi.mjs`), and compares each result with
`node:wasi` on a real directory. `tests/site/page.mjs` opens the page of
`site/build.mjs` in Chromium, with each example and each recorded case.
The job `site` of `.github/workflows/build.yml` runs the two tests. See
[`SITE.md`](SITE.md).

`tests/npm-browser.mjs` runs the npm package in Chromium, from a local
server with the paths of jsDelivr:

- `js/page.js`, the default file on a CDN: the first build, a new
  element, a new class, a change of the stylesheet, and a change with no
  new class (no build). A class that goes from the page stays in the CSS.
- `js/page.js` with `<link rel="stylesheet" type="text/tailwindcss">`:
  the file, a relative `@import`, an `@import` from the root, a plugin of
  the program, and a plugin file with no extension that imports a file.
  The server gives HTML for each other path, as a server for a single
  page. The browser does not apply the file, and the output has the
  place of the link in the cascade. The CSS is the same, byte for byte,
  as the output of the program for the same files on the disk. A change
  of a file on the server builds again, and a change of `href` too.
- `js/page.js` with a path in a `<style type="text/tailwindcss">`: the
  file comes from the URL of the page.
- The first visit: the page is hidden while the HTML is parsed, and
  shows with the first CSS. A reload: the CSS of the last build styles
  the page while the HTML is parsed.
- A page with plugins: its plugins run in the JavaScript engine of
  Chromium, and no realm stays after a build.
- `--cases DIR` (default `tests/upstream/cli-js`): each recorded case
  with JavaScript (plugins, configs, ES modules, TypeScript, errors) runs
  with `tailwind-browser.wasm` and `runWasm` in Chromium, and must give
  the output and the status of the official program, and the lines of
  its error output. A case with `--minify` runs with `tailwind.wasm`.
- `runWasm` with `tailwind-browser.wasm` gives an error for `--minify`,
  and `runWasm` with the URL of `tailwind.wasm` minifies.
- The package from a path with no package root (as the output of a
  bundler), the program in another directory with a hash in its name,
  and the option `runtime`: a build with a plugin gets the JavaScript
  files of `runtime/` in each case.
- The page script lowers the new CSS (`@function`, `@mixin`, `if()`,
  `sibling-index()`): the output has none of them, and the computed
  styles of the page are right.
- With `--official FILE`: on a page with `@theme`, `@utility`, `@apply`
  and variants, the CSS of `js/page.js` is the same, byte for byte, as
  the CSS of the browser build of Tailwind CSS (`@tailwindcss/browser` of
  the version of `UPSTREAM`).
- `js/browser.mjs`, the condition `browser`: `runWasm` in a module and in
  a Web Worker, and the URL of `tailwind.wasm` from the URLs of the CDNs.

The job `site` runs it.

## Benchmarks

`tests/bench/run.mjs` measures the time, the memory and the size of
`tailwind.com`, of the native program and of `tailwind.wasm`, against
the official npm CLI and the official standalone program. It also
compares each output with the output of the npm CLI. The job `bench` of
`.github/workflows/build.yml` runs it on Linux and macOS.
`tests/bench/versions.mjs` measures the two engines of `tailwind.com`
for older versions of Tailwind CSS, and compares their outputs. See
[`BENCHMARKS.md`](BENCHMARKS.md) for the results and the commands.
