# Hodos research and candidate design

Research and candidate design, 2026-12-21. Companion to [the brief](brief.md). All twelve owner decisions have been agreed in discussion. The accepted decisions and first consuming workflow are recorded in §7. The remaining detail is a candidate design for the standalone repository.

> Read this as a record of 2026-12-21. Later decisions replaced parts of it. A note such as this one marks each such part and names the decision, which is a row of "Later decisions" in section 7.

The core of the proposed library already exists in Haskell's `path` and PureScript's `pathy`. Scala's OS-Lib adds a particularly valuable distinction between a relative path that can ascend and a subpath that cannot. In TypeScript, several packages model absolute and relative paths, and one models URL paths separately. I found no TypeScript package whose documented public contract combines validated atomic segments, target-specific rules, file/directory-indexed composition, a total relative-directory monoid, an absolute-directory action, and explicit laws.

A small repository is defensible if that combination is the product. The basic algorithm is ordinary immutable sequence concatenation. Most of the work is defining which strings may enter the sequence, binding a renderer to the correct target, and proving that boundaries preserve the structure.

## 1. Prior art

### Method and evidence

I searched the named ecosystems, npm/JSR, GitHub, and package documentation for typed paths, validated components, checked append, POSIX/Windows paths, URL paths, and algebraic instances. The tables report documented behavior as of the research date. Law statements in the final column are either identified as upstream evidence or labeled as deductions. “Unestablished” means I did not find a published law or inspect a corresponding law test in the material available. It does not establish the absence of tests. Package READMEs and API sources were inspected where available, with published README excerpts used when registry pages refused direct access. No dependency was installed or evaluated for supply-chain readiness.

### Other languages

| Library and source | Distinctions in types | Composition, targets | Laws and evidence |
| --- | --- | --- | --- |
| Haskell [path](https://github.com/commercialhaskell/path), [Path documentation](https://hackage-content-origin.haskell.org/package/path), [OsPath variant](https://hackage-content-origin.haskell.org/package/path-0.9.6/docs/OsPath-Posix.html) | `Path b t` indexes absolute/relative and directory/file. Smart parsers and checked literals. | Directory on left, relative path on right, right endpoint preserved. Canonical separators and directory terminators, rejects parent traversal. POSIX and Windows variants; filesystem only. | Documents equality/representation equations and typed append. Restricted relative-directory concatenation and left anchoring give the laws in §2 (deduction). Specific associativity test unestablished. |
| Haskell [system-filepath 0.4.14.1](https://www.stackage.org/package/system-filepath), [API](https://hackage-content-origin.haskell.org/package/system-filepath-0.4.6/docs/Filesystem-Path.html), [0.4.14 Semigroup source diff](https://hdiff.luite.com/diff/system-filepath/0.4.13.4/0.4.14), [0.4.14.1 append source](https://hdiff.luite.com/diff/system-filepath/0.4.14/0.4.14.1) | Structured `FilePath`, runtime root, directory, filename and relative/absolute queries. | Append resets for fully rooted right operands, inherits a drive in one Windows root-relative case, and can promote a left filename into a directory component. Dot collapse is separate. Native path rules; deprecated in favor of filepath. | Actual Monoid and Semigroup instances, but the published append source yields right-identity and Windows associativity counterexamples (deduced in §2.1). Instance-law test suite unestablished. |
| Haskell [filepath / System.OsPath](https://downloads.haskell.org/~ghc/10.0.0.20260917/docs/libraries/filepath-1.5.5.0/System-OsPath.html) | OS-native path representation, with PosixPath and WindowsPath modules. Absolute/relative and file/dir inspected at runtime. | Combine handles Windows drive-relative and root-relative forms explicitly, absolute right side may replace left. Split/join, validation, normalization; filesystem only. | API states split/join equations, including valid-path reconstruction. Appending ordinary relative components is predictable, but arbitrary rooted forms need distinct rules. |
| PureScript [pathy](https://github.com/purescript-contrib/purescript-pathy), [Pathy 8.1 API](https://pursuit.purescript.org/packages/purescript-pathy/8.1.0/docs/Pathy), [sandbox API](https://purerl.github.io/package-sets/Pathy.Sandboxed.html) | Absolute/relative, file/dir indices, plus sandboxed path type. | Typed append and extend, current/root directory, parent navigation. Platform-independent abstract paths and explicit printers. Sandboxing is fallible before safe printing. No native Windows device/drive model or general URL query/fragment model established. | Documents example equations and sandbox conditions. Parent navigation and root behavior require a larger algebra than our restricted down-only lists. README links a [usage test suite](https://github.com/purescript-contrib/purescript-pathy/blob/main/test/Main.purs), but the test source was unavailable in this research session. Explicit append identity/associativity tests unestablished. |
| Rust [std::path](https://doc.rust-lang.org/std/path/struct.PathBuf.html) | Borrowed Path vs owned PathBuf, OS-native strings and parsed components/prefixes. Rootness/kind inspected dynamically. | Push/join can reset on absolute RHS; Windows prefix/root rules are more complex. Component access and lexical manipulation distinct from filesystem canonicalization. No URL type. | Standard API behavior documented, including platform cases. No public monoid contract established. |
| Rust [camino](https://docs.rs/camino/latest/camino/) | Utf8Path and Utf8PathBuf refine Rust paths to UTF-8. | Delegates host path behavior to std, including Windows; native path domain, no URL model. | UTF-8 invariant, standard composition behavior. No monoid law suite established. |
| Rust [typed-path](https://docs.rs/typed-path/latest/typed_path/) (additional close precursor) | Unix and Windows representations independent of build target, byte and UTF-8 variants. | Checked join/push reject problematic input including traversal, invalid components and rooted replacement. Balanced internal parent traversal can be accepted. URLs separate. | Documents checked-append regressions. Stronger boundary policy than std, but checked general append is fallible and therefore differs from a total binary operation. |
| Scala [os-lib](https://github.com/com-lihaoyi/os-lib) | Path (absolute), RelPath, SubPath (down-only), and PathChunk for construction. | Slash operator accepts a single dynamic name or explicit path value; up is explicit. Absolute paths cannot ascend past root. JVM filesystem/platform rules, no URL algebra. | README explains type and segment checks. SubPath concatenation is the direct precedent for the free monoid (deduction); law suite unestablished. |
| Python [pathlib](https://docs.python.org/3/library/pathlib.html), [PEP 428](https://peps.python.org/pep-0428/) | PurePosixPath/PureWindowsPath independent of host; concrete Path subclasses add filesystem operations. File/dir and absolute/relative are queries. | Slash/joinpath accepts strings or path objects; absolute input resets, Windows rooted-relative can retain drive; preserves parent components lexically because of symlinks. File URI conversion only. | Documented comparison, normalization and join behavior. No global monoid law contract established. |
| Swift [System.FilePath](https://github.com/apple/swift-system/blob/main/Sources/System/FilePath/FilePath.swift), [syntactic operations](https://github.com/apple/swift-system/blob/main/Sources/System/FilePath/FilePathSyntax.swift) | Native FilePath, Root and Component types; component kind includes current and parent. Runtime rootedness. | Component append, root-sensitive push, explicit lexical normalization and fallible lexical containment via lexicallyResolving. Windows prefixes and platform strings. No HTTP URL algebra. | Explicit containment and normalization contracts. Append of regular components has list laws (deduction); no general monoid law suite established. |
| Swift [swift-tools-support-core Path.swift](https://github.com/swiftlang/swift-tools-support-core/blob/main/Sources/TSCBasic/Path.swift), successor [Tuist Path](https://github.com/tuist/Path) | AbsolutePath and RelativePath with validating initializers. | Typed append of RelativePath or named components, lexical normalization and host-aware Windows handling. File/dir share type. Native filesystem only. | Typed composition is close to an action, but parent normalization at a root needs care. Upstream associativity test unestablished. |
| Haskell [strong-path 1.2.0.0](https://hackage.haskell.org/package/strong-path), [source](https://hackage.haskell.org/package/strong-path-1.2.0.0/strong-path-1.2.0.0.tar.gz) (added 2026-12-22, source read) | `Path s b t` has the standard (System, Posix or Windows), absolute or relative, and file or directory. The type also names the directory that a relative path starts from, and the file or directory it leads to. `castRel`, `castDir` and `castFile` change those names. | A layer over `path`. Append compiles only if the left path is a directory, both have one standard, and the right path is relative to that directory. A relative path may start with `../`, and append removes one name on the left for each. At an absolute root the extra ones are ignored. Those left over from a relative path are kept as a count. Literals are parsed at compile time. Conversion of a relative path to POSIX can fail. No URL paths. | Example tests in Hspec, and a comment that QuickCheck may suit some cases. I found no law stated or tested in the package. |
| Go [filepath.IsLocal and filepath.Localize](https://pkg.go.dev/path/filepath), [source for Windows](https://github.com/golang/go/blob/go1.27.5/src/internal/filepathlite/path_windows.go) (added 2026-12-27, source read) | None. `IsLocal` (Go 1.20) takes a string and answers true or false. `Localize` (Go 1.23) takes a string and returns a string or an error. | Both follow the rules of the system that the program runs on. `IsLocal` accepts a relative path that stays under its starting directory, so `a/../b` passes. On Windows, both refuse a colon and the names of devices, and ask Windows about a device name with an extension. `Localize` changes `/` to the separator of the system, and refuses `..` and an empty name. On Windows it also refuses a backslash. Neither function checks a Windows name for `<`, `>`, `"`, `\|`, `?`, `*` or a dot at the end. Symbolic links are left to the caller. | The documentation promises that `Join(base, path)` stays inside `base` if `IsLocal(path)` is true. I found no law about joining several paths in the documentation or in this source. |
| Go [os.Root](https://pkg.go.dev/os#Root), [source for Windows](https://github.com/golang/go/blob/go1.27.5/src/os/root_windows.go) (added 2026-12-27, source read) | A `Root` (Go 1.24) stands for one open directory. The names given to its methods are strings. | Its methods work only on what is under that directory, for example to open or create a file. A method returns an error if a name or a symbolic link leads outside. On Windows it also refuses the names of devices, by calling `IsLocal`. On Unix it does not stop a path that crosses into another file system or opens a device file. | The documentation states these limits. A `Root` works on the file system, which Hodos never reads. |
| Python [os.path.isreserved](https://docs.python.org/3/library/os.path.html#os.path.isreserved), [source](https://github.com/python/cpython/blob/v3.15.3/Lib/ntpath.py) (added 2026-12-27, source read and run) | None. The function (Python 3.13, Windows only) takes a path and answers true or false. | True if any name in the path ends in a dot or a space, contains a character that Windows forbids, or is the name of a device, with or without an extension. An empty path, `.` and `..` give false, and the drive is not checked. | The documentation says that the function approximates rules that change between versions of Windows. A comment in the source says that it returns true for names that may not be reserved, to be cautious. |

A distinction worth preserving from the Haskell source is endpoint intent. A typed directory can take a child, and a typed file is terminal. The type describes the lexical operation the caller intends. A named filesystem entry can change from file to directory independently of a path value, as [pathtype's documentation](https://hackage-content-origin.haskell.org/package/pathtype) points out.

> Added 2026-12-22. `strong-path` differs from Hodos in two ways that matter here. Its types say which directory a relative path starts from, and Hodos has no such type. Its paths can go up, and it drops the steps that would climb above the root, where Hodos refuses `..` in every text. Section 1 of [Directions after 1.0](future-directions.md) uses the same form for a path that goes up, a count and then names.

> Added 2026-12-27. The rows on Go and Python describe checks of names. They are the closest models found so far for the Windows rules in section 3. Hodos and Python refuse `nul.txt` whatever the version of Windows. Go asks the Windows that the program runs on, because [its source](https://github.com/golang/go/blob/go1.27.5/src/internal/filepathlite/path_windows.go) says that Windows 11 no longer reserves a device name with an extension. Microsoft's [.NET page on file paths](https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats) also gives Windows 11 as the version that changed this. [Windows names](windows-names.md) says why Hodos refuses these names.

| Text given as one name | `win32.segment` | Go 1.27.5 `IsLocal` on Windows 11 | Python `isreserved` |
| --- | --- | --- | --- |
| `NUL`, `COM1`, `CONIN$` | refused | refused | reserved |
| `nul.txt`, `COM1.txt` | refused | accepted | reserved |
| `a?b`, `a<b`, `a.` | refused | accepted | reserved |
| `a:b`, `C:x` | refused | refused | not reserved, because `a:` and `C:` are read as drives |
| `COM0`, `CLOCK$` | accepted | accepted | not reserved |
| `CONıN$`, with a dotless i | accepted | accepted | reserved |

> On 2026-12-27 we gave about 2.5 million short texts to all three checks, on a Mac. They were mostly the names of devices with endings or with one character changed. Go refused none of the texts that Hodos accepts. Python refused one, `CONıN$`, because Python's `upper()` turns `ı` into `I`. Windows treated the same name in small letters as an ordinary one in our test of 2026-12-26. For Go we compiled the functions of version 1.27.5 and replaced the call to Windows with a fixed answer. So the table takes Go's answers for `nul.txt` and `COM1.txt` from the comment in its source, and we have not run them on Windows.

### TypeScript and JavaScript ecosystem

The search targets filesystem path manipulation and URL construction, including libraries with TypeScript declarations. Typed object-property paths, TypeScript compiler alias resolution, router-specific template matching, and glob expansion are different problem domains.

> Changed on 2026-12-22. Typed routes are now work for after 1.0 ("Typed URL routes"), so the table below also has @simspace/trout, a route library.

| Library and source | Distinctions in types | Composition and targets | Law evidence |
| --- | --- | --- | --- |
| [typed-file-system-path](https://www.npmjs.com/package/typed-file-system-path?activeTab=readme), [author's design](https://pepicrft.me/blog/typing-paths-in-typescript/) | AbsolutePath, RelativePath, validating constructors that may throw. | Appending accepts raw strings including multi-component paths or a relative path value. Uses pathe (listed dependency); neither native target index nor endpoint-specific append nor URL model documented. | Example/API and test command; no published algebra established. |
| [path-ts 2.5.0](https://www.npmjs.com/package/path-ts?activeTab=readme) | Literal inference for join and related operations, typed path builder and aliases. | Release README specifies POSIX Node semantics even on Windows. Raw strings and cwd resolution supported. [Publisher project page](https://sister.software/projects/path-ts/) describes Windows and URL support, conflicting with the release README. Verify the exact tarball/version before adoption. | Documents runtime/type parity limitations, including cwd and recursion depth. No validated segment monoid contract established. |
| [nice-path 4.0.1](https://registry.npmjs.org/nice-path) (corrected 2026-12-26, source read) | One `Path` class for absolute and relative paths, so the compiler cannot tell them apart. `isAbsolute()` gives the answer when the program runs. | Replacement for Node's `path` module, for POSIX and Windows paths. The constructor and `concat` take raw strings, so `..` passes, and `normalize` resolves it. The separator is the first slash or backslash in the text. No choice of target, no types for files and directories, and no URL paths. | Examples in the documentation. No algebra stated. |
| [@thingts/path 3.0.1](https://www.npmjs.com/package/%40thingts/path?activeTab=readme) | Filename, RelativePath, AbsolutePath, relative/root/full URL path classes. | POSIX normalization including parent steps. Immutable join/resolve accepting strings; absolute resolve resets; file-looking paths can be extended. URL classes handle encoding, query/fragment and origin, trailing slash awareness. No Windows grammar documented for plain paths. | API examples, including query merging and reset. No relative-directory monoid with validated segment operands or explicit law suite established. Closest combined filesystem/URL candidate. |
| [@thingts/fs-path](https://www.npmjs.com/package/%40thingts/fs-path?activeTab=code) | FsPath extends AbsolutePath. | Adds actual filesystem operations, including metadata and copying, to the plain path domain. | Inherits navigation behavior. No additional algebra established. |
| [@yarnpkg/fslib](https://yarnpkg.com/api/yarnpkg-fslib), [PathUtils](https://yarnpkg.com/api/yarnpkg-fslib/interface/PathUtils) | NativePath, PortablePath and Filename are branded strings; PathUtils is parameterized by representation. | Join and resolve accept matching path types or Filename. Explicit native/portable conversion supports Windows and cross-platform virtual filesystems. Absolute/relative is a runtime query, endpoints share types. NativePath has an optional brand, so raw strings can satisfy that type. No HTTP URL model. | A substantial production precedent for representation tagging and NoInfer. No total validated relative-directory monoid contract established. |
| [pathlib-ts](https://pathlib-ts.hy2k.dev/api-reference/) | Pure and concrete paths, POSIX and Windows subclasses, like Python. | Join and relative computation, file URI conversion, path metadata and I/O. | Documentation describes CPython parity tests; no endpoint-indexed monoid contract established. |
| [pathe](https://github.com/unjs/pathe) | Node-style string functions. | Uniform forward slash normalization and path utilities. Supports cross-platform workflows, deliberately changes backslash interpretation. No HTTP URL path type. | Drop-in compatibility goal, no verified monoid laws. |
| [upath](https://github.com/anodynos/upath) | Node-style string functions plus extension helpers. | Projects backslashes to slashes across platforms, proxies Node path operations. No URL type. | README reports compatibility testing against Node's path tests. These test string operations, not a typed algebra. |
| [Deno @std/path](https://jsr.io/@std/path) | String functions with parsed component record, POSIX/Windows namespaces. | Explicit host or target operations, normalize/join/resolve and file URL conversion. Drive-relative paths recognized. | Semantic utility contract. No restricted carrier or advertised algebra. |
| [Effect 4 Path service](https://github.com/Effect-TS/effect/blob/main/packages/effect/src/Path.ts) | Injectable implementation over strings, parsed components, typed errors on file URL conversion. | Join, resolve, normalize, lexical resolveWithin, default POSIX or platform-provided implementation. | No carrier-level monoid. resolveWithin offers a valuable independent lexical containment operation. |
| [@mojojs/path](https://www.npmjs.com/package/%40mojojs/path) | Single Path wrapper including relative and absolute forms. | Cross-platform path construction and filesystem functions. No separate URL/endpoint types established. | Usage examples; algebra unestablished. |
| [@bemoje/path](https://www.npmjs.com/package/%40bemoje/path?activeTab=versions) | Raw path utilities including validity predicates. | Extends upath, with Windows validity check and extension manipulations. No typed validated component/indexed URL model documented. | Predicate and manipulation API, algebra unestablished. |
| [@synet/path](https://www.npmjs.com/package/%40synet/path?activeTab=code) | Path wrapper, separator and case-sensitivity configuration, boolean isAbsolute. | Raw-string joins and path inspection with configured style; no distinct indexed endpoint or URL domain established. | Examples and typed API, no monoid contract established. |
| [antipathy](https://www.skypack.dev/view/antipathy) | Path objects patterned after pathlib. | Filesystem and absolute-path operations on native paths. URL handling and explicit target-indexed components unestablished. | No published law contract established. |
| [patha](https://app.unpkg.com/patha%400.4.1/files/README.md) | Node-compatible string API. | POSIX/Windows path namespaces, Node/browser/Deno builds and containment/extension helpers. | Compatibility design; no typed monoid contract established. |
| [resolve-path](https://github.com/pillarjs/resolve-path), [TS declarations](https://www.npmjs.com/package/%40types/resolve-path?activeTab=readme) | String root/input and rendered string. | Fallible resolution with traversal, absolute input and NUL checks. Native paths. | Documented containment checks, no total composition claim. |
| [ufo](https://github.com/unjs/ufo) | String URL utilities and parsed URL records. | URL joining/resolving, pathname encoding and query operations. Native paths separate. | URL utility contract, no path monoid with validated operands established. |
| [vscode-uri](https://github.com/microsoft/vscode-uri) | URI component object with separate scheme, authority, path, query, and fragment. | Explicit file URI conversion; Utils.joinPath/resolvePath use POSIX path mathematics over the URI path. Supports Windows file URI representation. | Illustrates separation of URI components; no indexed lawful pathname carrier established. |
| [sanitize-filename](https://github.com/parshap/node-sanitize-filename) | Raw filename string transformation. | Removes invalid characters and reserved names and truncates to a byte bound for portability. May return empty or map distinct inputs to one name. No path/URL algebra. | Repository describes actual filesystem tests. Its lossy sanitization contract differs from rejection and preservation of accepted segment data. |
| [url-join](https://github.com/jfromaniello/url-join) | Strings, with TypeScript usage supported via declarations. | Joins and normalizes URL fragments, including query syntax. Native paths separate. | Example behavior rather than typed algebra. |
| [@simspace/trout 0.0.6](https://gitlab.com/simspace-oss/trout), [npm registry record](https://registry.npmjs.org/@simspace%2ftrout) (added 2026-12-22, source read) | A `RouteDefinition` type holds the fixed names, the type of each route parameter, and the type of each query parameter, required or optional. A fixed name with a slash, or with a colon at its start, does not compile. | Describes a URL path and its query together, then builds a URL from typed values or reads one back. Has codecs for strings, numbers, booleans, literals, dates, arrays, pairs and newtypes, and gives a pattern for React Router. fp-ts is a dependency as well as a peer dependency. The other dependencies are io-ts, parser-ts, monocle-ts and newtype-ts. | Property tests check that most codecs read back what they write. No algebra of paths is stated. |
| [@synstack/path 1.2.0](https://registry.npmjs.org/@synstack%2fpath), [repository](https://github.com/pAIrprogio/synscript) (added 2026-12-22, source read) | `AbsolutePath` and `RelativePath` are branded strings, and `AnyPath` is `string`. Files and directories share a type. | Wraps the host's `node:path`. `join` takes raw strings after the first argument, so `..` passes and is resolved. `resolve` and `dirname` use the current directory. Also has extensions, MIME types, a test of containment by name, and a path from an import URL. No choice of target and no URL paths. | Examples in the documentation. No algebra stated. |

**Adoption conclusion.** The closest native-oriented TypeScript alternatives are typed-file-system-path and nice-path, with path-ts particularly valuable for inference over literal strings. For combined plain/URL navigation, @thingts/path deserves first consideration. Yarn's fslib is also an established TypeScript precedent for preventing accidental portable/native representation mixing. @thingts/path's public documented types still allow extending a file-looking path, and raw string composition can contain arbitrary multi-segment or parent syntax. It supplies different guarantees. Further investigation of exact releases, declarations, and test trees would be necessary before asserting that any candidate could serve as the validating core. For the proposed API, the standard platform renderers and a short, explicit validation policy are sufficient dependencies.

> Replaced in part on 2026-12-22 ("Rendering"). Hodos joins its own text and depends on no platform renderer. The two TypeScript packages added to the table that day do not change the conclusion. @synstack/path checks no names. @simspace/trout solves a different problem, and three details of its source matter to Hodos. Its string parameter turns the value `..` into the path name `..`, which a standard URL parser then resolves. Reading a broken escape in a string parameter calls `decodeURIComponent` with nothing to catch the exception. A query with the same name twice keeps the last value. These come from reading the source, and the package was not run.

> Corrected on 2026-12-26. This page described nice-path by its [README of 2019](https://www.skypack.dev/view/nice-path), which has separate types for absolute and relative paths. Version 4.0.1 has one class for both, so nice-path no longer counts among the closest alternatives above.

### Which design to adopt

| Mechanism | Precedent | Proposed adaptation |
| --- | --- | --- |
| Typed append | Haskell path and PureScript pathy | Preserve the directory-left and relative-right rule. Add a target index. |
| Restricted relative subpath | OS-Lib SubPath | Use a list of validated down-only segments as the closed carrier. |
| Validation of dynamic components | OS-Lib and Rust typed-path | Fallible smart constructors; keep the combining operation total. |
| Root handling and lexical platform formatting | Node path.posix/win32, Swift FilePath | Explicit root tokens; render using the corresponding platform implementation. |
| HTTP URI components and encoding | WHATWG URL | Keep pathname, origin, query and fragment distinct. Support a deliberately limited canonical pathname grammar. |
| Concrete monoid value | Effect Reducer | Expose ordinary generic functions and an optional adapter. Use independent higher-kinded abstraction wherever a genuine higher-kinded interface warrants it. |
| Platform abstraction | Effect Platform Path service | Give the core a runtime-independent contract and provide target-specific native/URL renderers and platform adapters. |

> Replaced in part on 2026-12-22 ("Rendering" and "Higher-kinded types"). Root handling no longer renders with a platform implementation. The core uses a type lambda internally, and the Effect adapter is still to be built.

Three credible approaches are available. (1) Adopt an existing wrapper and add branded inputs at application boundaries, which minimizes implementation cost but inherits its general join semantics. (2) Build the narrow validated component algebra and delegate formatting to established libraries, which is the recommendation. (3) Build a full general path AST with navigation, normalization, arbitrary Windows prefixes and RFC/WHATWG URL references. That buys representational completeness at the cost of a considerably larger specification and fallible composition.

> Replaced in part on 2026-12-22 ("Rendering"). Approach (2) was taken, except that Hodos does its own formatting. Tests compare it with Node's.

## 2. Algebra

### 2.1 Correct the premise

Node's `join` joins pieces before normalizing. `resolve` searches for the rightmost absolute anchor. A local Node v26.6.0 probe verified the following (see [Node path API](https://nodejs.org/api/path.html)).

```ts
const J = path.posix.join
J("/data", "/x")               // "/data/x"
J(J("a", "/"), "..")           // "."
J("a", J("/", ".."))           // "a/"
J("", "a//b/../c")             // "a/c"
J("", "")                      // "."
```

Consequently associativity and a raw-string identity fail for unrestricted join. Indeed any candidate identity fails at the string "" because join always emits a nonempty string. Resolve is also nonassociative, even at a fixed cwd /w. For S = posix.resolve, S(S("a","b"),"c") = /w/a/b/c, whereas S("a",S("b","c")) = /w/b/c. Resolve cannot supply an identity for a relative input since its output is absolute.

Reset alone does not imply a law violation. Let a path token be (r, xs), where r is an optional root, xs a word of components. Define x ⋄ y as y if y has a root, and otherwise concatenate x's components with y's, retaining x's root. The rootless empty word is a two-sided identity. Given x,y,z, if z is rooted either grouping returns z. If only y is rooted, both groupings start at y and append z. If neither y nor z is rooted, both retain x's root and concatenate xs, ys, zs. Thus ⋄ is associative. This models a reset operation on unnormalized words with a simple optional root. Its proof has two important limits, exposed by the historical system-filepath implementation.

**The system-filepath instances do not satisfy the laws on all their values.** The 0.4.14.1 source shows that append of a rootless right operand copies the right operand's basename/extensions and adds any left filename to the directory components. Equality compares root, directory components, basename and extensions (after internal escaping is removed). For x representing the relative filename "foo" with no directories and e the instance's empty path, append(x,e) results in a directory component "foo" and no basename. That is structurally different from x. Right identity fails. It also has a Windows-specific inheriting rule: a current-volume root on the right inherits the left root only when the left is a drive-volume root. Let x have drive root C:, y have an independent UNC root, and z have a current-volume root (e.g. a root-relative path beginning with one backslash). In append(append(x,y),z), the UNC root replaces the drive first, so z retains the current-volume root. In append(x,append(y,z)), the inner result has the current-volume root of z, which then inherits the drive C: from x. The two results have different roots. Associativity fails. These are deductions from the [published append and equality source changes](https://hdiff.luite.com/diff/system-filepath/0.4.14/0.4.14.1) and the [published instance definition](https://hdiff.luite.com/diff/system-filepath/0.4.13.4/0.4.14). The Haskell package was not executed. Restricting the structure to relative directory words eliminates both failures.

Reset is a poor *contract for descendant construction* even when it is lawful. We want composition to preserve the selected anchor by construction.

### 2.2 Carriers

Fix a target T and a stable validation policy for T. A segment is an opaque value in S_T, a set of nonempty, validated strings. Denote finite sequences of S_T by S_T* and nonempty sequences by S_T+. Equality of paths is structural, with exact string equality on the accepted canonical segment representation. Equality is target-specific and takes root and endpoint into account. This is lexical equality, so Windows case-insensitive filesystem aliases and Unicode normalization aliases need not compare equal.

Define the disjoint carriers.

| Symbol | Type | Elements |
| --- | --- | --- |
| M_T | Relative directory | S_T*, including empty sequence ε |
| F_T | Relative file | S_T+ |
| R_T | Root | A validated, fully qualified root token for T |
| D_T | Absolute directory | R_T × S_T* |
| A_T | Absolute file | R_T × S_T+ |

An endpoint is an index on a sequence, rather than an inference from a dot or file extension. A URL path uses the analogous public indices TrailingSlash and NoTrailingSlash. Those describe URL syntax and composition, independent of the server's resource classification.

For POSIX R_T has the singleton root /. Windows R_T has drive roots and a subset of UNC server/share roots, described in §3. For URL R_T is the singleton pathname root /, relative to an origin supplied at a different boundary. Different targets have disjoint carriers even when their text matches.

Sequences can be arbitrarily long in this mathematical model. Actual platform length/volume constraints and allocation failures do not enter lexical acceptance of complete paths. A global length limit would break closure: two valid paths near the limit can concatenate to an over-limit path. If a deployment needs such a bound, check it at a fallible platform boundary or change the algebra to a partial operation. Per-component bounds do preserve closure.

### 2.3 Monoid and typed append

Define u · v as ordinary sequence concatenation and e = ε. Then (M_T, ·, e) is the free monoid on S_T. Its universal property: for every monoid (N, *, i) and function f: S_T → N, there exists a unique homomorphism h extending f. Define h(ε) = i and h(s₁…sₙ) = f(s₁) * … * f(sₙ). Associativity in N ensures the product is well-defined, grouping two words proves h(u·v)=h(u)*h(v), and decomposition into singletons forces uniqueness.

The elementary laws follow directly.

- Closure. Each word contains only members of S_T, and concatenation preserves that property.
- Associativity. Both (u·v)·w and u·(v·w) have length |u|+|v|+|w| with precisely the same ordered components. Therefore they are equal.
- Left identity. ε·u has no added components, so equals u.
- Right identity. u·ε likewise equals u.
- Noncommutativity. Distinct a,b give [a,b] ≠ [b,a]. Order matters.
- No inverse for a nonempty u. If u·v=ε then |u|+|v|=0, which implies both are empty.

Typed append has four cases.

| Left | Right | Output |
| --- | --- | --- |
| Relative directory | Relative directory | Relative directory |
| Relative directory | Relative file | Relative file |
| Absolute directory | Relative directory | Absolute directory |
| Absolute directory | Relative file | Absolute file |

The file-result cases preserve nonemptiness since their right operand is nonempty. These are heterogeneous operations with no closed binary combination for files. A file cannot be supplied as the left operand; an absolute path cannot be supplied as the right operand.

The terminal-file laws are e·f=f, (u·v)·f=u·(v·f). Proof is the same sequence equality. The file carrier is a left M_T-set, with u acting on f by prefixing it.

### 2.4 Action of relative directories

For d=(r,xs) in D_T and u in M_T, define d ▷ u=(r,xs·u). This is a right monoid action on D_T.

- Identity: d ▷ ε=(r,xs·ε)=(r,xs)=d.
- Compatibility: (d ▷ u) ▷ v=(r,(xs·u)·v)=(r,xs·(u·v))=d ▷ (u·v).
- Anchor preservation: root(d ▷ u)=r by the definition. The original component sequence xs remains a prefix.

The terminal operation D_T × F_T → A_T is defined by the same pair construction. For d,u,f, (d ▷ u) ▷ f=d ▷ (u·f), by associativity; this is typed compatibility, with a file result. A relative-file value does not act on D_T as a monoid element.

No meaningful identity is supplied for arbitrary absolute paths under append. Their roots are mandatory, their type prohibits two absolute operands, and absolute construction has an explicit starting anchor. A single absolute directory can be selected as a base for the action, including a deeper directory than the platform root.

The prefix theorem is lexical. For instance, a valid child name can be a symlink, junction, or mount that leads outside the base. Authorization, safe descriptor-relative opening, race-free containment, and filesystem existence are separate operations.

### 2.5 Parent navigation

Recommend excluding . and .. from S_T and excluding parent steps from the MVP path carriers. A parent operator or a path parsed from a general shell argument has additional semantics and should have an explicit interface.

If parents must be modeled later, an established representation is a word over S_T ∪ {up}. Interpret down(s) as push onto a directory stack and up as pop, failing at an explicit floor. The words still form a free monoid by concatenation; they induce **partial** endofunctions on the stack. Composition of partial functions is total as an operation on partial functions and associative. Evaluation on a stack is partial.

For words u,v, evaluation of u·v succeeds exactly when evaluation of u succeeds from the starting stack and evaluation of v succeeds from that intermediate stack. The result is identical because a left-to-right interpreter visits exactly those steps in that order. This gives a partial action with well-defined failure propagation. The floor must stay fixed across the entire evaluation. If each append assumes its own current directory is a fresh floor, appending [a] then [up] fails although the combined word [a,up] succeeds from the original base.

A normalized relative navigation representation consists of k unmatched leading ups followed by a down-only word xs. Repeatedly cancel adjacent down·up pairs. Each cancellation removes two symbols, hence terminates, and two occurrences of that two-symbol pattern cannot share a symbol. Disjoint cancellations commute, so the reduced normal form is unique. Concatenation followed by reduction is associative, with empty identity, because contextual insertion of a reducible pair cannot alter the final normal form. This representation captures the same partial stack action: pushing a component then popping it never fails, while popping then pushing can fail and cannot be canceled.

Calling these steps a group would be incorrect. down(a) followed by up is identity, but up followed by down(a) changes a stack ending in b to one ending in a and fails at the floor. A path-dependent inverse could restore the popped component only if the operation remembers what was there.

If above-root motion is silently clamped, arbitrary words act by total functions, but this discards violation information. For example, evaluating ../a at the root gives /a under clamping and an error under the intended floor. The relative normal form does not make parent traversal safe, and lexical cancellation may be unsuitable for real symlinks. The restricted down-only model avoids all these semantic choices.

### 2.6 Normalization

Core values are canonical from construction. There is no need for a separate normalizing append operation. N(v)=v on the carrier, so N(N(v))=N(v). A parser may accept multiple spellings for one value (e.g. Windows separator aliases or missing directory suffix when endpoint supplied). Define successful normalization of an input as C(s)=render(parse(s)), keeping target and endpoint fixed. Section 3 proves parse(render(v))=v on the admitted lexical domain. Then C(C(s))=render(parse(render(parse(s))))=render(parse(s))=C(s). Malformed or disallowed inputs fail before normalization.

> Qualified on 2026-12-22 ("Reading POSIX text", "Windows names and roots" and "URL text"). The lenient readers first rewrite the few spellings they accept, and then read strictly. A text that is refused may therefore have been rewritten in part before it fails.

General path normalization is a different transformation and need not preserve the filesystem object reached through symlinks. There is no claim that raw Node join, normalizing strings twice, or repeated URL resolution forms the same algebra.

## 3. Rendering and parsing

### Shared admission rules

Admit only nonempty Unicode scalar strings, excluding NUL and exactly "." or "..". A JavaScript string may contain an unpaired UTF-16 surrogate. Reject those explicitly so UTF-8 conversion and URL encoding can preserve accepted values. Preserve the exact Unicode sequence, including distinctions between composed and decomposed characters. No implicit case folding, Unicode normalization, shell expansion, or percent decoding applies to native names.

Use the appropriate target-specific validation after these common rules. Segment validation deals with lexical components, while platform filesystem validity varies by filesystem, namespace, permissions, length configuration, and mount. The domain is deliberately narrower than all native paths. In particular, POSIX filenames may contain non-UTF-8 bytes that a JS Unicode string cannot represent losslessly. Node provides byte-oriented filesystem arguments, which would require a different carrier. [Node filesystem paths](https://nodejs.org/api/fs.html#file-paths)

| Target | Segment policy | Root policy |
| --- | --- | --- |
| POSIX | Exclude /. A backslash, colon, percent sequence, CON, spaces and dots within a name are literal and permitted. | Single /, reject ambiguous leading // on imported paths. No home, cwd or machine lookup. |
| Windows (ordinary Win32 names) | Exclude both separators, colon, angle brackets, quote, pipe, question mark, asterisk, ASCII controls U+0001–001F, trailing space/dot, case-insensitive reserved device names with or without extension. | Fully qualified drive (one ASCII letter, colon, separator) or validated UNC server and share; no device namespace or relative-to-drive roots. |
| HTTP(S) URL pathname | Exclude /, backslash, NUL, ASCII C0 controls and DEL. Permit other Unicode scalars and data characters such as %, ?, #, :, and space, which will be encoded as component data. | / within a separately selected HTTP(S) origin. No scheme, authority, query or fragment as a path component. |

> Made exact on 2026-12-22 ("Windows names and roots"). The POSIX and URL rows still hold. A Windows name also refuses U+0000, as the shared rules say. A share refuses the names `pipe` and `mailslot`, which are message channels, and `IPC$`.

POSIX's double-leading-slash behavior can have implementation-specific meaning. Reject that spelling on import to avoid changing the root with Node normalization. [POSIX pathname resolution, §4.16](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html), [Node normalize documentation](https://nodejs.org/api/path.html#pathnormalizepath)

Windows reserved device checks must include CON, PRN, AUX, NUL, COM1–COM9 and LPT1–LPT9 and the documented superscript digits ¹, ², ³ in COM/LPT names. Check the prefix before the first dot case-insensitively, including variants such as NUL.tar.gz. A conservative policy can trim spaces immediately before the extension for the purpose of that check and reserve CONIN$ and CONOUT$ as well. Those are explicit policy exclusions, not a claim to reproduce every possible device-name rule. Alternate data streams introduce colon syntax outside this grammar. [Microsoft naming rules](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file)

> Settled on 2026-12-22 ("Windows names and roots"). The conservative policy was adopted: spaces before the dot are allowed for, and `CONIN$` and `CONOUT$` are reserved. `COM0` and `COM10` are ordinary names.

Do not impose the historical MAX_PATH limit in combination. Windows path and component limits depend on API, volume and long-path configuration. A documented optional per-segment cap (e.g. 255 UTF-16 code units) is algebra-compatible, but arbitrary total path length checks must happen at the eventual I/O boundary. No exact volume-validity promise belongs to the lexical type. [Microsoft path length rules](https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation)

A PortableSegment satisfies the intersection of the POSIX and ordinary Windows naming policies. It converts explicitly and totally to a POSIX or Windows segment. Because each portable segment belongs to both native segment sets, mapping a word of portable segments into either native word preserves concatenation and the empty word. Filesystem-dependent length limits remain at the eventual I/O boundary.

> Replaced on 2026-12-22 ("Portable names"). There is no `PortableSegment`. Every valid Windows name is a valid POSIX name, so the Windows names are the portable ones, and the argument above about words holds for them.

The agreed URL policy permits literal '%' in decoded segment data. The constructor accepts decoded text; the encoded-path parser splits before decoding each segment exactly once and then validates it. For example, 100% complete renders as 100%25%20complete. An encoded slash %2F is rejected as a separator, whereas %252F decodes to the literal data %2F and round trips as %252F. This assumes downstream URI processing follows a single decode discipline. A consumer with additional decoding or rewriting needs a separate application policy for its own boundary.

### Native canonical rendering

Follow Haskell path's terminal separator convention. A file always has a nonempty component list and renders without a trailing separator. A directory always renders with exactly one trailing separator, including the empty relative directory (`./` or `.\`) and native roots. This gives endpoint intent a representation in text and makes canonical rendering injective for a fixed target.

The formatter receives a validated root token if absolute, the immutable sequence of validated segment strings, and the endpoint tag. For the POSIX adapter use `path.posix.join` on the root and sequence (or the sequence alone). For Windows use `path.win32.join`. On the admitted domain neither renderer needs to interpret parent motion nor embedded separators. Apply the directory terminator after join if missing. Render a root from its root token, and special-case the relative empty directory. Implementations can use a direct delimiter join for very large sequences if needed to avoid JS rest argument limits, with differential tests against the standard renderer on ordinary sizes.

> Replaced on 2026-12-22 ("Rendering"). Both native targets join the root, the names and the last separator directly, without `path.posix.join` or `path.win32.join`. Node's functions are the reference in the tests.

| Value | POSIX | Windows |
| --- | --- | --- |
| Relative directory ε | ./ | `.\` |
| Relative directory [a,b] | a/b/ | `a\b\` |
| Relative file [a,b] | a/b | `a\b` |
| Absolute root directory | / | `C:\` |
| Absolute file [a,b] | /a/b | `C:\a\b` |
| UNC absolute directory | outside domain | `\\server\share\a\b\` |

Native import must validate the raw string before a call to any normalizer that could discard rejected syntax. Provide a strict canonical parser and a distinct tolerant importer. The importer with explicit anchor and endpoint may accept an absent directory terminator, a single dot as the empty relative directory, repeated internal native separators and Windows drive/slash aliases. Validate using an explicitly documented admission rule that rejects parent tokens, incompatible roots, empty file paths, and unrecognized syntax before any normalization. The strict parser accepts the canonical render language, never inspects the filesystem, and is deterministic on every input.

> Made exact on 2026-12-22 ("Reading POSIX text" and "Windows names and roots"). The lenient reader accepts a fixed list of spellings, applies them in a fixed order, and then reads strictly. It also drops one `./` or `.\` from the start of a longer path.

For Windows, root identification needs more than `isAbsolute`. Classify the accepted grammar before passing a root to join. Canonicalize drive letters to uppercase, use backslashes for roots, and preserve server/share spelling under lexical equality. A UNC root has two required nonempty fields, each validated by its own policy. Begin with ordinary DNS/NetBIOS-style ASCII hostnames and a conservative share-name subset satisfying the ordinary Windows segment policy, with additional share syntax a future choice. The tolerant root importer accepts forward separators, with canonical output always using backslashes.

> Made exact on 2026-12-22 ("Windows names and roots"). The strict reader accepts only a capital drive letter and backslashes, and refuses any text that starts with `/`. Only the lenient reader makes a small letter a capital and a slash a backslash.

| Windows input | Interpretation | Proposed admission |
| --- | --- | --- |
| `C:\foo` | Fully qualified drive path | Accept according to endpoint and names |
| `c:/foo` | Equivalent lexical drive spelling under our canonicalization | Accept in a lenient parser |
| `C:foo` or `C:` | Drive-relative to that drive's current directory | Reject from both relative and absolute carriers |
| `\foo` or `/foo` | Root of the current drive with drive unspecified | Reject as incomplete root |
| `\\server\share\foo` | Fully qualified UNC path | Accept for validated server/share |
| `\\server` or `\\server\` | UNC without share | Reject |
| `\\?\C:\foo` or `\\.\COM1` | Extended/device namespace | Reject, outside ordinary grammar |

Local Node v26.6.0 probes verified that win32.isAbsolute("C:foo") is false, win32.isAbsolute("\\foo") is true, and win32.join("C:foo", "bar") retains the drive-relative syntax. win32.parse exposes a separate root for a complete UNC share. These are lexical observations on macOS, not tests of Windows filesystem APIs. The drive-relative current-directory behavior is specified in [Node path](https://nodejs.org/api/path.html) and [Microsoft's path rules](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file).

> Decided on 2026-12-22 ("Tests on Windows"). The rules for Windows names are to be tested against Windows itself.

### URL rendering

URL paths are their own carrier with the same list algebra. They are not full URLs. A path value knows whether it is root-relative or relative and whether its last slash is intended. A separate validated origin supplies HTTP(S) scheme, host, and port; the WHATWG URL implementation canonicalizes origins (including default ports and host casing). HTTP route paths ending in / may identify different resources from corresponding paths without /.

Construct a canonical pathname by applying `encodeURIComponent` to each admitted *decoded* segment and then joining with slash. Individual encoding avoids accidentally making separators or query syntax out of data. The relative empty directory renders as ./, a relative file as a nonempty encoded word, a root-relative directory as / plus encoded word with trailing slash, and the root directory as /. Empty segments internal to a URL path (//) are valid in general URL syntax but are outside this restricted grammar.

For the absolute HTTP(S) URL boundary, take a fresh URL initialized from the validated origin, assign the rendered rooted path to `pathname`, and add query and fragment only via their own parameters. Do not pass an arbitrary relative reference to `new URL(userText, base)`. Relative URL resolution can remove a base filename, recognize a scheme or authority, and reinterpret dot segments. By first applying the typed directory action, the resulting path is rooted within the selected origin.

> Replaced on 2026-12-22 ("URL text"). Hodos has no origin type and does not join a path to a server. The caller assigns a rendered absolute path to the `pathname` of a standard `URL`, as the README shows.

```ts
// Given logical components ["api", "A?B#C", "café"] and file endpoint:
const u = new URL("https://example.test/")
u.pathname = "/api/A%3FB%23C/caf%C3%A9"
u.searchParams.append("limit", "10")
// https://example.test/api/A%3FB%23C/caf%C3%A9?limit=10
```

This uses standard component encoding together with the WHATWG serializer. Canonical URL parse reverses it in a particular order. Inspect raw pathname for root/endpoint and delimiters, split on literal slash, decode each segment exactly once via decodeURIComponent, then validate the decoded value. Reject invalid UTF-8 escapes, empty internal components, decoded slash/backslash and decoded current/parent names. Include %2F, %5C, %2e, %2e%2E and mixed .%2e among reject cases. Include %25 and %252F among acceptance/round-trip cases for literal percent data. Strict canonical import additionally compares the re-encoded spelling. In particular, decoding unreserved percent escapes yields aliases that a lenient parser could canonicalize. A generic URL object's pathname may already have hidden dot-segment navigation performed by the URL parser. Treat importing an already-parsed URL as importing a canonicalized value, with no guarantee about the original URL text. To enforce rejection on untrusted input, validate the raw path component before feeding it to WHATWG parsing.

> Made exact on 2026-12-22 ("URL text"). After splitting, each name is checked for well-formed UTF-8 before it is decoded, so `decodeURIComponent` cannot throw. The strict reader then compares the spelling, and the name rules come last. The lenient reader accepts escapes that are not needed, small hexadecimal digits, the literal characters `$ & + , ; = : @`, and one `./` at the start.

Local Node probes confirm that assigning /a/%2e%2E/b to URL.pathname produces /b, encodeURIComponent("%2F") produces "%252F", encodeURIComponent("?") produces "%3F", and lone surrogates throw URIError. Thus running URL construction on unvalidated text can lose structural information. [WHATWG URL path and dot-segment algorithms](https://url.spec.whatwg.org/), [ECMAScript encodeURIComponent](https://tc39.es/ecma262/#sec-encodeuricomponent-uricomponent)

Query is structured data, potentially an ordered multimap with repeated keys, serialized through URLSearchParams. Fragment is a separate optional locator and needs an explicit encoding policy if supported. The pathname core should never interpret, copy, or merge query or fragment. A full URL equality/round-trip promise would need its own contract for ordering, plus-vs-space, absence-vs-empty markers, fragment encoding, and origin normalization.

> Still true of 1.0. Query parameters come after it, as part of typed routes ("Typed URL routes").

Use Node's fileURLToPath/pathToFileURL for file URLs if introduced later, including Windows UNC mapping and encoded separator rejection. A native path, a file URL and an HTTP pathname have distinct types and conversions. [Node URL module](https://nodejs.org/api/url.html#urlfileurltopathurl-options)

> File URLs are a candidate for after 1.0, in [Directions after 1.0](future-directions.md). Node's documentation, read on 2026-12-22, says that `fileURLToPath` decodes `%2e%2e` and then normalizes the path, so it does not refuse a climb.

### Boundary laws

For each fixed target, define R as the canonical renderer on the four path carriers M_T, F_T, D_T and A_T, and P as the strict inverse parser with the corresponding anchor and endpoint grammar. R_T is an internal root-token domain. Rendering a root as a path means rendering the absolute directory (r, ε).

**Round trip.** P(R(x))=x. For native paths the root spelling is uniquely parseable, each validated segment excludes the target delimiter, and file/directory is recorded by the terminator, with designated distinct spellings for ε and roots. Therefore splitting and recognizing the root/terminator recover each component in order. For HTTP pathnames, the encoded representation contains no literal inter-component slash from data, and each nonempty valid scalar segment decodes to its exact input. The admitted decoded values cannot trigger WHATWG single/double-dot normalization. There are no empty internal segments. The root/terminator conventions recover the tags. This is a proof for the proposed grammar, contingent on platform renderer behavior for admitted inputs and covered by differential tests.

> Simpler since 2026-12-22 ("Rendering"). The proof no longer depends on what a platform renderer does with admitted input, because Hodos joins the text itself.

**Injectivity.** If R(x)=R(y), apply P to both sides; x=y. Target context is part of the claim, because identical lexical text can have different meanings across targets. Windows roots are canonical values (e.g. both c: and C: import as C: when fully qualified), so the proof does not require recovering original letter case of an imported drive spelling.

**Canonicalization.** R(P(s))=s for strictly canonical admitted strings. For an explicitly lenient parser, the output may differ but the normalization is idempotent (§2.6). Arbitrary input need not be in the parser's domain.

**Preservation of composition.** If rendered directory strings are combined by the bridge operation J_T(s,t)=R(append(P(s),P(t))), then R(append(a,b))=J_T(R(a),R(b)) follows by the round-trip proof. More concretely, for nonempty relative suffixes in the native adapters, canonical normalized joining followed by applying the endpoint terminator agrees with rendering the combined sequence. Empty suffix is handled as identity rather than relying on the special textual form ./ in a downstream join. For URLs, encoded segment concatenation with slash and a single endpoint terminator agrees with rendering the combined sequence. Raw string concatenation on canonical rendered paths alone does not have the same identity: ./ is not an empty string. Generic URL resolution on arbitrary reference strings is outside this homomorphism.

**Object identity and operating system equality.** There is no inverse guarantee for resolving links with realpath, for host path case normalization, for HFS/APFS normalization policy, or for HTTP servers that decode or rewrite paths. On disk a directory/file designation can become stale. No algebraic law proves filesystem existence, authorization, or actual I/O success.

## 4. Type-level encoding

### Higher kinded types

A higher-kinded parameter abstracts over a type constructor such as F<_>. For example, implementing a generic map that works both for arrays and Option needs to apply F to some A and B. TypeScript parameterization over an individual concrete type A does not provide that ability directly.

In fp-ts the URItoKind registry maps a URI (extended via module augmentation) and argument types to concrete types. Effect 4's HKT module uses a TypeLambda with In, Out2, Out1 and Target fields, instantiated by Kind<F, In, Out2, Out1, Target>. [fp-ts source](https://github.com/gcanti/fp-ts/blob/master/src/HKT.ts), [Effect HKT source](https://github.com/Effect-TS/effect/blob/main/packages/effect/src/HKT.ts)

A monoid on RelDir<"posix"> is a value over a single concrete type. A generic function concat<T> can specialize to any target T by ordinary parametric polymorphism. Phantom indices for endpoint and anchor are ordinary parameters. An action additionally quantifies over two concrete carriers. Neither construction requires a type constructor parameter. Even a generic Monoid<A> or Action<D,M> interface needs only first-order type parameters. The owner also explicitly supports robust higher-kinded abstractions when they are useful. If an interface abstracts over path type constructors, use an independently defined type-lambda encoding, drawing on Effect's established encoding and respecting applicable licensing if vendoring source. Type-level witnesses erase at compile time. Runtime combinators, if any, belong in tree-shakable modules, and the Effect adapter remains optional.

> Decided on 2026-12-22 ("Higher-kinded types"). The core has its own type lambda, used internally by `Option`, `Result` and the instances for paths.

### Candidate API

Prefer opaque immutable objects for path and segment values. Private constructors or non-exported unique-symbol brands prevent ordinary structural fabrication. An opaque object is harder to accidentally interpolate than a branded string, and immutable component storage provides the sequence semantics directly. A branded string can be adequate for a segment, but JavaScript will then treat that segment as a raw string in every string context. Below uses objects for both, with an invariant target witness to prevent TypeScript from inferring a union target to make incompatible operands fit.

> The code block below is a candidate, and the library has a different surface. Each target is a namespace, `posix`, `win32` or `url`, with its own `segment`, `directory`, `directoryFrom`, `file`, `empty`, `parse`, `parseLenient` and `render`. The data of a path is behind a private symbol and is read with functions. `portableSegment`, `toNativeSegment`, `parseOrigin` and `toUrl` do not exist. The `ok` form of `Result` was replaced twice, by "Result shape" and then, for the public functions, by "Public result".

```ts
type NativeTarget = "posix" | "win32"
type Target = NativeTarget | "url"
type Anchor = "rel" | "abs"
type DirectoryEndpoint<T extends Target> =
  T extends "url" ? "trailingSlash" : "dir"
type TerminalEndpoint<T extends Target> =
  T extends "url" ? "noTrailingSlash" : "file"
type Endpoint<T extends Target> =
  DirectoryEndpoint<T> | TerminalEndpoint<T>

declare const segmentBrand: unique symbol
declare const pathBrand: unique symbol

type Segment<T extends Target> = {
  readonly target: T
  readonly [segmentBrand]: (target: T) => T
}

type Path<T extends Target, A extends Anchor, E extends Endpoint<T>> = {
  readonly target: T
  readonly anchor: A
  readonly endpoint: E
  readonly [pathBrand]: (target: T) => T
}

type RelDir<T extends NativeTarget> = Path<T, "rel", "dir">
type RelFile<T extends NativeTarget> = Path<T, "rel", "file">
type AbsDir<T extends NativeTarget> = Path<T, "abs", "dir">
type AbsFile<T extends NativeTarget> = Path<T, "abs", "file">
type UrlPath<A extends Anchor, E extends Endpoint<"url">> = Path<"url", A, E>

declare const portableBrand: unique symbol
type PortableSegment = { readonly [portableBrand]: true }

type Result<A, E> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly error: E }

declare function segment<T extends Target>(
  target: T, input: string
): Result<Segment<T>, InvalidSegment>

declare function portableSegment(input: string): Result<PortableSegment, InvalidSegment>
declare function toNativeSegment<T extends NativeTarget>(
  target: T, segment: PortableSegment
): Segment<T>

declare function empty<T extends Target>(
  target: T
): Path<T, "rel", DirectoryEndpoint<T>>

declare function relativeDirectory<T extends NativeTarget>(
  target: T, segments: readonly Segment<NoInfer<T>>[]
): RelDir<T>

declare function relativeFile<T extends NativeTarget>(
  target: T,
  segments: readonly [Segment<NoInfer<T>>, ...Segment<NoInfer<T>>[]]
): RelFile<T>

declare function relativeUrlDirectory(
  segments: readonly Segment<"url">[]
): UrlPath<"rel", "trailingSlash">

declare function relativeUrlTerminal(
  segments: readonly [Segment<"url">, ...Segment<"url">[]]
): UrlPath<"rel", "noTrailingSlash">

declare function parsePath<T extends Target, A extends Anchor, E extends Endpoint<T>>(
  target: T, anchor: A, endpoint: E, input: string
): Result<Path<T, A, E>, InvalidPath>

declare function importPath<T extends Target, A extends Anchor, E extends Endpoint<T>>(
  target: T, anchor: A, endpoint: E, input: string
): Result<Path<T, A, E>, InvalidPath>

declare function append<T extends Target, A extends Anchor, E extends Endpoint<T>>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<NoInfer<T>, "rel", E>
): Path<T, A, E>

declare function equals<T extends Target, A extends Anchor, E extends Endpoint<T>>(
  left: Path<T, A, E>, right: Path<NoInfer<T>, NoInfer<A>, NoInfer<E>>
): boolean

declare function render<T extends Target, A extends Anchor, E extends Endpoint<T>>(
  value: Path<T, A, E>
): string

declare const originBrand: unique symbol
type HttpOrigin = { readonly [originBrand]: true }

declare function parseOrigin(input: string): Result<HttpOrigin, InvalidRoot>
declare function toUrl<E extends Endpoint<"url">>(
  origin: HttpOrigin, pathname: Path<"url", "abs", E>
): URL
```

These are illustrative declarations, not an implementation. The opaque symbol witnesses must not be publicly constructible. A runtime representation stores and protects the target, endpoint, root (if any) and immutable array in private state. Constructors should copy input arrays or use immutable storage. Return only frozen values or read-only copies so an alias cannot mutate a previously admitted segment/path. No validation should call the actual filesystem or rely on host process state.

Compile with strictFunctionTypes (normally enabled by strict). The function-valued witness makes T invariant, and NoInfer on the child prevents its target participating in inferring T. The declarations are illustrative and should be validated against compiler inference during implementation. Type-only witnesses can be expressed as private phantom fields rather than actual runtime functions. NoInfer is available in modern TypeScript. [TypeScript NoInfer docs](https://www.typescriptlang.org/docs/handbook/utility-types.html#noinfertype)

Runtime tags remain useful because dynamic input, type assertions, JavaScript callers, package duplication, and schema deserialization cross the static trust boundary. Public constructors validate such data. A practical API can choose named posix/win32/url factories for better inference and to avoid exposing Path<T> for a union target. If supporting a dynamically selected target, use a discriminated union of concrete path values, narrow first, then compose. A widened Path<Target,...> by itself does not guarantee equal runtime tags.

> Settled on 2026-12-21 and 2026-12-22 ("Named constructors" and "Rendering"). The named factories were chosen, as module namespaces.

The same design can use separate concrete modules and a shared internal routine. Keep the renderer specific at the public boundary because passing a rendered string to an arbitrary filesystem or URL API loses its indices. Export convenient native adapters and URL pathname/origin constructors, while the generic implementation remains shared. Add no implicit string conversion to the opaque values.

> Replaced in part on 2026-12-22 ("URL text"). There is no constructor for an origin.

Example use (values have been decoded successfully):

```ts
declare const root: AbsDir<"posix">
declare const tenant: RelDir<"posix">
declare const filename: RelFile<"posix">
declare const remote: UrlPath<"rel", "trailingSlash">

const target = append(append(root, tenant), filename)
// AbsFile<"posix">
const text = render(target) // at the filesystem boundary

// @ts-expect-error file is terminal
append(target, tenant)
// @ts-expect-error absolute path cannot be RHS
append(root, root)
// @ts-expect-error URL path cannot be a native suffix
append(root, remote)
// @ts-expect-error raw string cannot bypass admission
append(root, "../other")
```

If a filename is formed from a user name plus ".json", validate the completed name as a segment (or use a checked extension operation). A suffix operation can violate Windows device/name/length rules even when its constituent values are valid under some other type. The initial API only needs the single-segment constructor.

> Settled on 2026-12-24 ("File extensions"). `withExtension` takes a name that was already checked, and an extension of ASCII letters and digits. The result then breaks no rule on characters, dots or devices. It can still be too long for a system.

Git tree paths have a different root/context, separator grammar, byte domain and reserved-entry policies. A Git tree component should never acquire POSIX access semantics solely because both use /. Globs express patterns over names and must have their own parser/evaluator. Display formatting is a one-way presentation function. None may silently coerce to a native or URL path.

## 5. Effect 4 integration

I inspected the public Effect 4 sources rather than using the older @effect/typeclass API. The [Combiner source](https://github.com/Effect-TS/effect/blob/main/packages/effect/src/Combiner.ts) exposes an ordinary binary combine over A, and [Reducer](https://github.com/Effect-TS/effect/blob/main/packages/effect/src/Reducer.ts) adds initialValue and combineAll, with the default folding left-to-right. Neither requires HKT. The signatures map directly to the proofs in §2.

Illustrative adapter, using the POSIX specialization:

```ts
import { Combiner, Reducer } from "effect"

const concat = (a: RelDir<"posix">, b: RelDir<"posix">) => append(a, b)
const combiner = Combiner.make(concat)
const reducer = Reducer.make(concat, empty("posix"))

declare const root: AbsDir<"posix">
declare const parts: ReadonlyArray<RelDir<"posix">>
const dir = append(root, reducer.combineAll(parts))
```

> Names replaced since. The empty directory is `posix.empty`, and `RelDir<"posix">` is `Path<"posix", "rel", "dir">`.

Reducer is appropriate only for the relative-directory carrier. Absolute-directory append is an action, so supply `append` as the action and fold relative directories before applying them. No fake identity absolute path, no arbitrary concatenation of relative files, no combining values of different targets. If optimizing combineAll to avoid quadratic repeated array copying, flatten the list once and obey the same law as the default fold. That is an optimization contingent on profiling.

The current [Effect Path service](https://github.com/Effect-TS/effect/blob/main/packages/effect/src/Path.ts) is a string-valued platform service, offering join, resolve, normalize, parse, file URL conversions with BadArgument errors, and resolveWithin(root,input) returning an Option. The implementation derives lexical containment from platform operations and rejects rooted input. It provides an established fallible operation when an application must import a general external path beneath a trusted root. The default service layer is POSIX. Its string-valued join contract does not refine the component type or endpoint.

Following Effect Platform's abstraction, separate the pure path algebra and validation policies from the platform-specific rendering implementations. Provide a Node-compatible standard adapter first, including Bun usage in the Skills repo. An optional Effect adapter maps the same core into Effect's platform implementations. Use Path only if its implementation matches the path value's target and the expected renderer semantics. In particular, yielding a host Path service and rendering a win32 value on a macOS POSIX layer is incorrect. Explicitly use Node's posix/win32 renderers for target-independent construction, or supply named, tested Effect render adapters for each target. The URL renderer uses URL. Use platform FileSystem effects at the resulting boundary, allowing their I/O errors to remain distinct from lexical parse errors.

> Replaced on 2026-12-22 ("Rendering" and "Effect adapter"). The renderers use no platform function, so the adapter has none to supply. It reads the core directly.

### Schema and error model

Validation is synchronous, deterministic, and independent of Effect environment. Make one canonical validator for each target. An optional Schema integration should reuse that validator via a checked string schema and transform/brand into the *same* opaque segment value. Never maintain a second regex or delegate validation to general Path.normalize. Effect 4 uses `Schema.String.check(Schema.makeFilter(predicate))`; transformations and failing getters can decode into another schema. [Effect 4 Schema migration](https://github.com/Effect-TS/effect/blob/main/migration/schema.md)

If segment representation is a branded string, a checked schema with a matching brand can provide an ergonomic constructor. For the proposed opaque object, an explicit codec is preferable: decode calls segment(target, raw) once, reporting its typed error as a Schema issue, and encode extracts the original validated logical string. Path schemas decode structural data containing target, anchor, endpoint and input or component/root payload, validating every field. Encoding uses the canonical representation. Do not use Schema cast/brand as a substitute for validation or decode URI components twice. For an Effect-first application an adapter can expose schema decoding directly, while a dependency-free core can return a small discriminated Result. No service requirement is necessary to parse lexical input.

> Decided on 2026-12-22 ("Public result" and "Effect adapter"). The core's result and the public result have different shapes. The adapter reads the core's and keeps `_tag`.

Suggested domain errors, with stable tags and structured diagnostics:

| Error | Details |
| --- | --- |
| InvalidSegment | target, reason (empty, separator, dot, NUL/control, reserved name, trailing dot/space, unsupported Unicode), optional component index |
| InvalidRoot | target, reason (incomplete drive or UNC, disallowed namespace, unexpected anchor or scheme) |
| InvalidPath | target, syntax/endpoint mismatch, noncanonical spelling, or nested component/root error |
| InvalidEncoding | malformed percent triplet, invalid UTF-8, rejected decoded component |
| PlatformPathError | optional render-for-I/O policy failure, e.g. configured size limit, if implemented |

> Replaced on 2026-12-22 ("Errors of a reader", "Windows names and roots" and "URL text"). The table groups the errors differently from the code. A reader gives `InvalidRoot`, `WrongAnchor`, `WrongEndpoint`, `InvalidName` or, for URLs only, `InvalidEncoding`. `InvalidEncoding` covers a broken escape, bytes that are not UTF-8 and a spelling the reader does not accept. A decoded name that breaks a rule is an `InvalidName`. `win32.share` gives `InvalidServer` or `InvalidShareName`. There is no `PlatformPathError`. In public the field that tells errors apart is `code` ("Public result").

Errors carry stable enum/discriminant values for callers. Human-readable text is derived at the presentation boundary and need not contain sensitive filenames. In Effect the first four can be mapped to typed failure values, or represented as Schema issues during decoding, while platform errors use the corresponding platform service error channel. Lexical append over valid fixed-target values has no domain error. Bad values from untyped callers should be rejected at the admission boundary.

Keep the core dependency-free apart from runtime standard APIs, and ship Effect 4 integration in an optional subpath export with an optional peer dependency in the first release. Pin a compatible Effect 4 and TypeScript version before implementing and verify exact declarations; source references above describe currently published APIs and tracked main sources.

## 6. Testing

### Laws and properties

[fast-check's property documentation](https://fast-check.dev/docs/reference/properties/) and [string arbitrary documentation](https://fast-check.dev/docs/reference/arbitraries/primitives/string/) supply the testing primitives. Construct generators from the proposed representation and public admission API, plus independent malformed inputs. A law test should compare structural values via lexical equality or an independent representation oracle, never JavaScript object identity.

For each target run the following properties.

| Property | What the generator and oracle must establish |
| --- | --- |
| Closure and order | Two generated valid relative directories concatenate into the exact ordered components of both. All components still pass the validator. |
| Associativity | Compare both parenthesizations for independent words including ε, using structural equality and an independent array oracle. |
| Identity | Verify each side with empty and generated directory values. |
| Free construction | Folding singleton segments produces the same path as constructing directly from the generated list. |
| Directory action | Generate each root variant, arbitrary starting directory, and two independent relative words; test action identity, compatibility and preservation of exact root and component prefix. |
| Terminal file append | Generate a nonempty file word and verify heterogenous associativity and endpoint preservation. File paths never become empty on success. |
| Canonical round trip | For every carrier, parse(render(x)) equals x, including ε, single component, root-only, multi-component descendants, and each root type. |
| Canonical normalization | For allowed alternative spellings, parse/render twice yields the same spelling. Invalid syntax fails before platform normalization. |
| Rendering composition | Render action/append and independently construct expected canonical native/URL output using the corresponding standard platform machinery and known valid segment grammar. |
| Rendering injectivity | For distinct generated values within one target (varying root, endpoint and components), rendered text differs. Use pair generation with a deliberate differing field and an independent structural oracle. |
| Rejection | Public parsers reject independently generated invalid data (including nested fields and bad anchors). Error tags correspond to the violated invariant. |
| Immutable semantics | After constructing a path from an array and externally mutating the input array, rendering/equality still yields the original value. Public exposures cannot mutate previously constructed values. |
| Reducer adapter | combineAll([])=ε, combineAll(xs)=independent sequential append, and concatenating independently folded collections equals folding their combined collection. |
| Schema adapters | If built, decode accepts exactly the corresponding core syntax, encode/decode round trips, invalid data rejects with a diagnostic corresponding to the core error. |

Property examples are specifications for a future implementation. There are no library test results yet. The algebraic proofs are for the mathematical model and property tests would verify that actual code implements that model.

> No longer true on 2026-12-22. The library exists for all three targets, and `test` holds its tests. The adapters for Reducer and Schema are not built, so their rows are still specifications.

### Generators

Avoid only generating typical filenames or obtaining valid cases by filtering a vast random string domain. Generate valid and invalid categories independently, using weighted alternatives and diagnostic labels or statistics to track category coverage. Keep generators small enough to shrink to a distinctive counterexample, while periodically exercising longer sequences.

| Category | Cases to force |
| --- | --- |
| POSIX names | One-character, dotfiles, multiple dots, embedded backslash/colon/percent/whitespace, control chars other than NUL within the chosen policy, supplementary Unicode, leading ~. Invalid slash, NUL, empty, and the exact dot tokens `.` and `..`. The name `...` remains valid. |
| Windows names | Case variants of every reserved name, COM¹/²/³ and LPT¹/²/³, optional extensions, spaces before a dot, trailing single or multiple dot/space, ADS colon, separators, controls. Similar allowed prefixes (COM10, CONIFER) should remain accepted. Generate drive letters, canonical/alias drive roots, complete and incomplete UNC, drive-relative and root-relative forms, device namespace paths. |
| Unicode | NFC/NFD pairs (e.g. é and e + combining acute), combining marks, emoji and astral code points, non-ASCII names unrelated to Latin case folding, unpaired surrogate code units deliberately injected. Length boundaries measured in UTF-8 bytes vs UTF-16 units where a policy imposes limits. |
| URL segments | Spaces, literal ? and # data, colon, @, non-ASCII, characters escaped differently by individual URI encoders. Invalid %2f/%2F, %5c/%5C, dot encodings/mixed forms, malformed %, %GG, overlong/truncated UTF-8, decoded slash, controls, empty and repeated separators. Generate literal percent data and accept %25 and %252F with one decode. Test path/query/fragment independently and verify origin remains constant. |
| Path shapes | Directory ε, absolute root, one name without extension, file with many dots, differing file vs directory tags for same names, long sequences, slash at each position, duplicate separators, trailing separator, raw "." and "..". Generate above-root traversal separately for any future navigation model. |
| Platform boundaries | Run POSIX and Windows path string tests on all OSes via explicit namespaces. Where actual native I/O is promised, run smoke tests on both Linux/macOS and Windows using temporary fixtures and distinguish actual OS failure from lexical acceptance. |

> Extended on 2026-12-22 ("Tests on Windows" and "Known attacks"). The Windows rules are to be tested on Windows, and the known path attacks become part of the suite.

For URL malformed encodings, generate raw input directly. A generator using encodeURIComponent on known-valid data cannot possibly cover the bad percent sequences. For Windows reserved names use an independently written reference list and casing variants, not the implementation's own filter. For valid Unicode use code-point-aware generators and intentionally introduce isolated surrogate code units in invalid cases. For canonicalization compare equality of logical components, not visible glyphs.

A passing example only establishes that one chosen execution works. A property with an independently generated domain and an independent oracle explores many orders, names, depths, and root variants, reports a seed and shrunk input on failure, and checks interactions such as reassociation. It remains finite evidence, so attach the proofs as the actual universal argument. Retain any shrunk counterexamples as deterministic regressions, and record the seed/path of failures for reproduction. Verify that deliberately faulty implementations (e.g. swapping concat operands, stripping dots from valid names, accepting %2F, aliasing mutable arrays, returning file tag as dir) fail the intended properties.

Static negative tests, with strict compiler settings and @ts-expect-error, should cover absolute RHS, file LHS, crossing each pair of targets, raw strings, union inference, wrong root shape, invalid endpoint and zero-component relative file. Ensure expected-error lines truly produce errors (tsc fails unused directives). Positive type assertions verify output target/anchor/endpoint and Reducer inference. Test that TypeScript rejects normal structural fabrication; separately test JavaScript/untrusted import through the runtime constructors.

Independent fixed regressions should include the Node nonassociativity examples from §2.1, drive-relative vs fully qualified paths, UNC root-only normalization, POSIX literal backslash, identity rendering, every reserved Windows device variant, URL dot-segment collapse, encoded slash and raw dot traversal. Use these to verify that the new library admits and rejects the intended domain.

## 7. Scope, cost and repository viability

### Smallest release worth shipping

A credible version 0.1 should be a lexical path construction package for Node-capable TypeScript rather than a general filesystem utility suite.

1. Shared opaque immutable segment and path carriers with endpoint and target indices.
2. POSIX and ordinary fully qualified Windows roots, including UNC, with strict validators and canonical parser/renderer. Keep slash normalization and incomplete Windows roots explicit.
3. Restricted HTTP(S) pathname carrier, its renderer/parser and an explicit function binding a rooted pathname to a validated origin. Query and fragment can use standard URL APIs after construction.
4. Relative-directory empty and append, relative-file constructor, typed directory-to-relative append, equality, target-aware rendering and parsing.
5. Algebraic proofs, property tests, static misuse tests, documented input grammar and limits. Ship the optional Effect Reducer, Combiner and Schema adapter using the same validator. Include PortableSegment and the separate strict and tolerant parsers.

> Changed on 2026-12-22. Item 3 has no function that binds a path to an origin ("URL text"). Item 5 has no `PortableSegment` ("Portable names"). The release gains the public result, a way to tell a drive from a share, the known attacks and a stricter check for untrusted names.

The following belong in later design work if required by actual clients: parent traversal and relative-to computation, filesystem access and symlink-aware containment, cwd resolution, device/extended namespace Windows paths, raw byte POSIX paths, glob evaluation, Git tree paths, arbitrary URL references/schemes, query/fragment algebra, URL-to-native conversions, literal-template or type-level path normalization, custom target plugins, and platform length checks that depend on a volume.

> Changed on 2026-12-22. Route and query parameters are now decided for after 1.0 ("Typed URL routes"). File URLs and checks of length are candidates in [Directions after 1.0](future-directions.md).

### Rough cost

These estimates assume small pure functions, no custom collection implementation, existing Node and WHATWG rendering, and primarily a single positive grammar per target. Lines count handwritten TypeScript excluding generated output, package settings and docs. This is a planning estimate only.

| Piece | Production LOC | Test LOC | Test cases/properties |
| --- | ---: | ---: | ---: |
| Opaque values, result/errors, immutable sequence and append/equality | 100–170 | 100–170 | 10–16 |
| POSIX and Windows admission/root parsing, canonical native rendering | 180–300 | 200–350 | 20–35 |
| HTTP pathname validation, codec, origin binding | 100–180 | 130–240 | 12–20 |
| Compile-time misuse suite and cross-target law matrix | 0–30 | 120–220 | 20–30 |
| Effect Reducer/Combiner plus Schema adapters | 40–100 | 50–120 | 6–10 |
| **Total** | **420–780** | **600–1,100** | **68–111** |

Tests here are named property specifications and fixed cases, each property generating hundreds to thousands of examples. Some properties are parameterized over targets. The initial repository could be sized at several focused days of engineering and review, with most of the variance in native/URL grammar decisions and test design. There is little value in a new general-purpose HKT system, custom path joining algorithm, regex DSL, or in implementing general parent normalization before the restricted algebra is useful.

> Replaced in part on 2026-12-22 ("Higher-kinded types" and "Rendering"). The core has a small type-lambda encoding, and joins paths itself.

A release can have a documented core and explicit adapter subpath exports. Keeping the algebra independent of Effect permits standalone use, while exposing optional adapters maps directly to the consuming ecosystem. Node 24+ or another chosen supported baseline, strict TypeScript, fast-check and standard test tooling would suffice. Support the Node-compatible Bun runtime for the first consuming workflow as well. Browser support would require an explicit platform-independent renderer such as Deno @std/path or browser-compatible Node API implementation with differential testing. Start with the actual consumer environments.

> Changed on 2026-12-22 ("Rendering"). The renderers call no Node function, so a browser needs no renderer of its own. Nothing has been tested in a browser.

### Accepted owner decisions

The twelve decisions from the design discussion form the agreed starting contract.

| # | Decision | Accepted choice |
| --- | --- | --- |
| 1 | Core guarantee | Safe lexical construction from untrusted names via smart constructors and total typed composition. |
| 2 | Effect 4 dependency | Dependency-free core, optional Effect adapters shipped in the first release. Use independent, established HKT encodings if higher-kinded abstraction is useful, without an Effect HKT dependency. |
| 3 | Directory rendering | Canonical native directories end in one separator. Empty relative directory uses dot plus separator. |
| 4 | Input syntax | Separate strict canonical parser and tolerant importer; tolerance applies to explicitly allowed spelling aliases only. |
| 5 | Windows roots | Fully qualified drive and ordinary UNC roots supported. Current-drive, drive-relative, incomplete UNC and extended/device namespaces excluded. Made exact on 2026-12-22 by "Windows names and roots" and "Drives and shares". |
| 6 | Portability | Explicit PortableSegment refinement with total conversions into POSIX and Win32 segments. Check filesystem-dependent limits at the I/O boundary. Replaced on 2026-12-22 by "Portable names". |
| 7 | URL encoding | Literal percent is admissible decoded data and encoded exactly once. Encoded input is parsed once, validating decoded components. Inner empty segments and non-HTTP(S) schemes excluded. |
| 8 | URL endpoint names | TrailingSlash and NoTrailingSlash are URL-specific indices with the same directory/terminal algebraic roles. |
| 9 | Parent movement | Down-only core. Future parent navigation may be a separate fallible operation with fixed floor. |
| 10 | Additional domains | Git tree paths and globs are separate future domains. Display strings are explicit presentation outputs. |
| 11 | Runtime | Node-compatible first, Unicode scalar names, platform-independent core. Use Effect Platform as prior art for the runtime boundary; support Bun for the Skills integration. |
| 12 | Acceptance consumer | Skills repository. |

### Later decisions

| Date | Decision | Choice |
| --- | --- | --- |
| 2026-12-21 | Undecided targets | A public constructor or parser refuses, at compile time, a target whose type is a union, so the caller branches on the platform first. The candidate API in section 4 allowed two values of the same union type to be appended although their targets differ at runtime. Evidence and test requirements are in the [path core evidence plan](plans/2026-12-21-path-core-evidence-plan.md). |
| 2026-12-21 | Pipeable append | `append` works directly, `append(base, child)`, and in a pipe, `append(child)(base)`. In the first release the core exports no `pipe` function and paths have no `.pipe()` method ([considered later](future-directions.md)), so it stays dependency-free and works with any pipe. |
| 2026-12-21 | Named constructors | Each target has its own constructors, such as `posix.segment(text)` and `url.segment(text)`, in place of a target argument. This meets the rule on undecided targets with no extra types. |
| 2026-12-21 | Files | `file(name)` takes one segment, and longer files come from `append(directory, file)`. The candidate's nonempty list could be emptied before the call. |
| 2026-12-21 | Inspection | A path exposes `target`, `anchor`, `endpoint` and `segments`; a segment exposes `target` and `text`; an error exposes `_tag` with `text` or `index`. All are readonly. Replaced by "Opaque values" below. |
| 2026-12-21 | Equality | `equals` takes any two paths of one target. Different anchors or endpoints compare unequal. Two targets do not type-check. |
| 2026-12-21 | Opaque values | Replaces "Inspection" above. A path's or a segment's data sits behind a unique symbol that its module does not export, with no class. Consumers read it with functions: `textOf`, `segmentsOf`, `targetOf`, `anchorOf` and `endpointOf`. A spread or an `Object.assign` copy cannot change what these return. |
| 2026-12-21 | Result shape | `Result` is a `Success` with a `success` field or a `Failure` with a `failure` field, told apart by `_tag`, as in Effect 4. This replaces the `ok` form of the candidate API in section 4. Replaced on 2026-12-22 by "Public result" below, for the public functions. The core keeps this form. |
| 2026-12-21 | Reading a target | `targetOf` reads paths only. A segment's target is in its type, and nothing needs to read it at runtime. A reader for segments can be added later without breaking anyone. |
| 2026-12-21 | Limit of totality | `segment` is where text can fail. `directory`, `file` and `append` are total for ordinary typed values and return a path, not a `Result`. Values built to get around the type system are outside the promise: casts, `any`, and arrays altered with `Object.assign`, which TypeScript accepts. |
| 2026-12-22 | Directory from raw texts | Each target gets `directoryFrom(texts)`, which checks each text as `segment` does and returns a `Result`. It gives only the first failure, as `{ position, reason }`: the index of the text in the list, and the same `InvalidSegment` that `segment` returns. The text itself is left out, because the caller holds it and errors reach logs. |
| 2026-12-22 | Names for helpers | An internal helper that does what an Effect function does takes that function's name and behavior, as `all`, `map`, `mapError`, `flip` and `fromNullishOr` do, and a test compares it with Effect's. The core stays free of dependencies. |
| 2026-12-22 | Absent values | Absence inside the core is an `Option`. `undefined` appears only in `fromNullishOr`, which reads what a native method returns. |
| 2026-12-22 | Higher-kinded types | The core uses a type lambda, after Effect 4's encoding, and not module augmentation, which needs a global registry that would ship in the type declarations. `Option` and `Result` have functor, applicative and monad instances. Relative directories are a monoid that acts on absolute directories, and the paths of a target are a category. A path holds no value to map, so it is not a functor. The instances are internal, and tests run each law on every instance. |
| 2026-12-22 | Composition | Internal helpers take their data last and join with `flow`. The core exports neither. Qualified by "Pipe and flow" below. |
| 2026-12-22 | Tree-shaking | A bundle holds only what it imports. `package.json` declares no side effects, and `posix` and `url` are marked pure. A test bundles single exports and checks what each one leaves out. The namespaces themselves need no mark, as "Rendering" below says. |
| 2026-12-22 | Pipe and flow | Qualifies "Composition" above. Code that has a value uses `pipe`, and code that makes a function uses `flow`. A curried function is never applied by hand. [Code style](code-style.md) has the rule. |
| 2026-12-22 | Rendering | `posix`, `win32` and `url` are module namespaces, and the constructors that run when a module loads are marked pure. `render` joins text itself, without `node:path`, and the tests use `node:path` as a reference. This replaces the platform renderers of sections 1, 3 and 5. |
| 2026-12-22 | Reading POSIX text | `parse(anchor, endpoint, text)` accepts exactly what `render` writes. `parseLenient` also joins repeated separators after a name or a dot, drops one `./` from the start if something follows it, and adds the separator that a directory lacks. `//` at the start is refused. |
| 2026-12-22 | Errors of a reader | A text with several faults gives the first of `InvalidRoot`, `WrongAnchor`, `WrongEndpoint` and the first bad name, `InvalidName`, with its `position` and `reason`. No error holds the input text, except for the fixed words `.` and `..`. |
| 2026-12-22 | Windows names and roots | The target is `win32`. A path starts at a drive or a share, and keeps its root. The strict reader accepts backslashes and a capital drive letter only. A server is an ASCII letter or digit, then letters, digits, `.`, `-` and `_`. A share follows the rules for names, and is not `pipe` or `mailslot`. Letter case is kept, so paths that differ in case are different. |
| 2026-12-22 | Portable names | There is no `PortableSegment`. Every valid Windows name is a valid POSIX name, and `posix.fromWin32` converts a relative Windows path and cannot fail. This replaces decision 6 in part. Limits that depend on the file system are still checked at the I/O boundary. |
| 2026-12-22 | URL text | A text is split at `/`, and then each name is decoded once and checked. The strict reader refuses an escape that `render` would not write. The lenient reader adds and joins no slash, because `/docs` and `/docs/` can be different pages. `//` at the start is refused, because a browser reads a server there. Hodos does not join a path to a server. |
| 2026-12-22 | Public result | The public functions follow [Zod's `safeParse`](https://zod.dev/basics). A result is `{ success: true, data }` or `{ success: false, error }`, and `code` tells one error from another. `parse` throws and `safeParse` returns the result. The other functions that can fail come in the same pairs. `_tag` stays inside the library. This replaces "Result shape" above. Built on 2026-12-23. |
| 2026-12-22 | Effect adapter | The adapter is an optional entry point. It reads the core directly and keeps `_tag`, as Effect does. It was planned for 1.0, and "Adapters after 1.0" below moves it. Not built yet. |
| 2026-12-22 | No platform adapters | 1.0 has no adapters to Node's path functions, because the renderers and readers need none. This replaces decision 11 in part: the library still runs on Node and Bun first. |
| 2026-12-22 | Drives and shares | 1.0 lets a caller tell a Windows drive from a share, and refuses `IPC$` as the name of a share. Built on 2026-12-23, as `win32.rootOf`. |
| 2026-12-22 | Known attacks | The known path attacks are part of the test suite of 1.0. Built on 2026-12-23. |
| 2026-12-22 | Untrusted names | 1.0 has a stricter check for untrusted names, such as those of uploaded files. The caller chooses it, and the ordinary rules do not change. Built on 2026-12-24, as `uploadSegment`. The [design](plans/2026-12-23-a04-upload-segment-design.md) has its rules. |
| 2026-12-22 | Tests on Windows | The Windows rules are tested on real Windows with GitHub Actions. Issues 1 to 6 of the public repository hold the work. Finished on 2026-12-23. [Windows names](windows-names.md) has the results. |
| 2026-12-22 | Typed URL routes | After 1.0, Hodos does every job of @simspace/trout: typed URL routes with route and query parameters. In the owner's words, "It should do all the business functions." It need not copy that library's API or accept every input that it accepts. Query strings stay out of the first release. |
| 2026-12-22 | Other work after 1.0 | An optional fp-ts adapter. Reading and writing the file name in a Content-Disposition header is a candidate, and other HTTP headers stay out. [Directions after 1.0](future-directions.md) has these and the candidates that the owner likes. |
| 2026-12-22 | Public errors | `code` has the core's names, such as `InvalidName`, in a nested `reason` too. The error of `safeDirectoryFrom` has `code: "InvalidName"` with `position` and `reason`, as the error of `safeParse` does. One file in Format makes the change from `_tag`. Built on 2026-12-23. |
| 2026-12-22 | What is thrown | A plain `Error` whose `cause` is the failure that the safe form returns. Its message lists the codes. Neither holds the caller's text, except for the fixed words `.` and `..`. One file may throw, and the lint refuses `throw` in the rest of `src`. Built on 2026-12-23. |
| 2026-12-22 | Reading a public result | The type is `SafeResult`. `data` does not compile until `success` has been checked, which is stricter than Zod, where it compiles and gives `undefined`. Built on 2026-12-23. |
| 2026-12-23 | Laws of equality | `equals` is a lawful equality for the paths of each target: reflexive, symmetric and transitive, and in agreement with `render` and `append`. Tests try each law on every path of at most two names from a small alphabet. |
| 2026-12-23 | Adapters after 1.0 | 1.0 has the main entry only. The adapters for Effect, fp-ts and neverthrow ship together in the next release. This changes decision 2. Replaced on 2026-12-24 by "Adapters in 1.0" below. |
| 2026-12-24 | Path service | A program takes its path functions from its environment and names no system. `NativePaths` is the interface, and `posixPaths` and `win32Paths` implement it. Decision 11 took Effect Platform as the model for this. "No platform adapters" had dropped it, for a reason that covers only Node's functions. Built on 2026-12-24. |
| 2026-12-24 | Native names | A name of a native path must be valid on both systems, so it follows the Windows rules on Linux too. `posix` still accepts every POSIX name. |
| 2026-12-24 | Writing a native path | A path can start at a root of the other system, so writing can fail, and its type says so: `safeRender` returns a result, and `NativePaths` has no `render` that throws. In the owner's words, "If computation can fail, even if rare, it's a partial function." |
| 2026-12-24 | File extensions | `extension` checks one or more ASCII letters and digits, and `withExtension` adds it to a checked name. Adding cannot fail. A name is not pasted together from strings. The [design](plans/2026-12-24-a05-native-paths-design.md) has the proof. |
| 2026-12-24 | Adapters in 1.0 | 1.0 has adapters for Effect, fp-ts and neverthrow, each at an entry point of its own. A failure has `_tag` for Effect and fp-ts, and `code` for neverthrow. This replaces "Adapters after 1.0". Built on 2026-12-25. |
| 2026-12-25 | Schemas for native paths | The Effect entry has `native.PathFromString`, which asks for the service `Paths` to decode and to encode, and `native.SegmentFromString`, which needs no service. Built on 2026-12-25. |
| 2026-12-25 | Input of the wrong type | A value that is not text gives `NotText`, and `directoryFrom` gives `NotAList` for a value that is not an array. Both add to the decision of 2026-12-22 on public errors, which knew only `InvalidName` for a list. A Windows server name that is not text gives the present `InvalidServer`. An array that runs code of its own when it is read can still get around the checks. |
| 2026-12-25 | Values of the wrong kind | Replaces "Limit of totality" in part. A public function now checks a path, a name or an extension that reaches it through a cast or `any`. The codes are `NotAPath`, `NotAName` and `NotAnExtension`. A real path of the wrong kind, such as a Windows path given to `posix.render`, also gives `NotAPath`, with the kind that the function needs in `expected`. A path from a second copy of Hodos gives `NotAPath` without `expected`. `win32.drive` gives `InvalidRoot` for anything but one capital letter. `safeRender` returns the failure, and functions without a safe form, such as `append` and `equals`, throw it. Built on 2026-12-26. |
| 2026-12-25 | Lists with a hole | Adds to "Input of the wrong type". `directoryFrom` and `directory` give `NotAList` for a list with a missing item, such as `new Array(3)`. 1.0.0 skipped the holes. Built on 2026-12-26. |
| 2026-12-25 | Wrong words for a reader | Adds to "Errors of a reader". If the anchor or the endpoint that a program asks for is not one of the valid words, `WrongAnchor` or `WrongEndpoint` has no `expected`. The word can come from a request, and errors reach logs. Built on 2026-12-26. |
| 2026-12-25 | Files of a Linux distribution | Narrows "Windows names and roots". The server `wsl$`, in any letter case, is the one exception to the characters of a server name, so `\\wsl$\Ubuntu\home\` is a path. Built on 2026-12-26. |
| 2026-12-25 | Lowest version of Node | Adds to decision 11. Hodos runs on Node 22 or later. 1.0 asked for Node 24, which no row here recorded. Built on 2026-12-26. |
| 2026-12-25 | Failure codes in 1.x | No later 1.x version adds a code, except to `uploadSegment`, whose check may need a new rule for a newly found attack. |
| 2026-12-26 | Failure codes in 1.x | Replaces the row above. A later 1.x version can add a code. Semantic Versioning does not require more, and the README asks for a `default` case. |
| 2026-12-26 | Lenient reading of URL text | Adds to "URL text". `parseLenient` reads a literal `[`, `]`, `\|` and `^`, which a browser or `URL` can leave as they are. It refuses a literal colon in the first name of a relative text, such as `a:b`, because a browser can read `a` as a scheme. `./a:b` and `a%3Ab` are read. The strict reader does not change. Built on 2026-12-26. |
| 2026-12-26 | White space and blanks in untrusted names | Adds to "Untrusted names". `uploadSegment` also refuses white space of any kind at the start or the end, three or more white space characters in a row, the blank braille character U+2800, and format characters that draw nothing. The 13 format characters that a font draws, such as U+06DD, pass, and so do two spaces inside a name. The new code is `WhiteSpace`. Built on 2026-12-26. |
| 2026-12-26 | Printing a path | Narrows "Opaque values". `console.log` shows the target, anchor, root, endpoint and names of a path. `String(path)` and `JSON.stringify(path)` do not throw, because an error there would break loggers that write JSON. Built on 2026-12-26. |
| 2026-12-26 | Untrusted names on a Windows code page | Adds to "Untrusted names". A program can convert a name to an older Windows character set, a code page, and Windows then replaces some characters. `uploadSegment` refuses a name that can leave its folder in this way: `´` (U+00B4) and `ˊ` (U+02CA) anywhere, `Š` (U+0160) or U+0301 at the start, a name of only dots or bullets, and two or more dots that have, on each side, a character that can become a separator or an end of the name. It also refuses a name that can become a hidden one, such as `•htaccess`. The rules also hold after Unicode normalization. They refuse harmless names such as `Škoda.pdf`, because Hodos cannot see what a program does with a name later. `file-Škoda.pdf` passes. The list of characters comes from a test on Windows with 137 code pages. Built on 2026-12-26. |
| 2026-12-26 | Look-alikes of a colon | Narrows the rule in the [design](plans/2026-12-23-a04-upload-segment-design.md) of `uploadSegment`, which let every look-alike of a colon pass. `uploadSegment` now refuses a name whose second character can become a colon, such as `C：a.txt` or `A…b.txt`, because the name can become a path on another drive. It passes if the first character is a decimal digit or a Han, Bopomofo, kana or Hangul letter, as in `例：a.pdf`. `議事録：最終.docx` passes because the colon comes later. Built on 2026-12-26. |
| 2026-12-27 | Escapes and signs from a code page | Adds to "Untrusted names on a Windows code page". `uploadSegment` also checks the text that an older Windows program could make of a name. It refuses the name if that text has an unsafe escape, has the form of a short name of Windows, or starts with `~` or `-`. So `a%2ƒb`, `1～3.pdf`, `～memo.txt` and `─ notes.txt` fail. In doubt, Hodos refuses, although `～` is common in Japanese ranges. `1月～3月.xlsx` passes, because a short name has only digits between the `~` and the ending. Built on 2026-12-27. |
| 2026-12-27 | Escapes of `~` and `-` | Adds to "Untrusted names". At the start of a name, or in a short name, `%7e` counts as `~` and `%2d` as `-`. Elsewhere both escapes pass, as in `foo%7Ebar.txt`. Built on 2026-12-27. |
| 2026-12-27 | Names that become the name of a device | An exception to refusing in doubt. `còn.txt` passes, although it can become `con.txt`. Windows can take `con.txt` for the console, and then the upload is not stored as a file. "Còn" is a common Vietnamese word, and the owner accepts that risk. |
| 2026-12-27 | Device names in fullwidth letters | Narrows "Names that become the name of a device". `uploadSegment` refuses a name that NFKC turns into the name of a device, such as `ＮＵＬ.txt`, with `LookAlikeName`. `còn.txt` and `NUL•txt` still pass. Built on 2026-12-27. |

### First acceptance workflow in the Skills repository

Use the real recursion fixture manifest and preparation workflow in `checks/effect-v4-lint/recursion-case-inputs.ts` in the Skills repository and its caller `checks/effect-v4-lint/recursion-cases.ts`. The existing package manifest pins Effect 4.2.1 and TypeScript 6.0.3, and the runner uses Bun and Node-compatible APIs. This is an observed consumption opportunity, not a proposed rewrite of the whole checker.

The manifest validator currently checks relative-file/source-root strings by splitting them on slash, rejecting empty and dot components and applying its application-specific forbidden pattern characters. Then expectedFor reads a fixed expected.json file beneath a supplied directory, prepare joins a manifest expectFile string to an actual fixture project and reads/writes it, and the main runner builds per-case fixture directories from manifest case names. These operations exercise the exact validated-name, relative suffix, root directory and terminal file contracts under discussion.

Use them together as the first acceptance case.

- Validate the known fixture root as an absolute native directory.
- Admit the manifest case name as a validated component (retaining the existing slug restriction).
- Import expectFile as a relative file, and sourceRoot as a relative directory, preserving the existing application-specific no-glob and extension policy.
- Construct the fixture project directory and child paths using typed append. Render at calls to the filesystem and subprocess APIs.
- Keep fixture inventory checks, content validation, subprocess flags and symlink-specific test behavior at their current application boundaries.
- Run the existing recursion case tests with their established expected outcomes, add targeted malformed-manifest cases if needed to exercise admission, and check the optional Effect adapter against the checker's pinned Effect version. Use the library's own cross-target tests for Windows, portable names and HTTP pathnames, which this native consumer may not exercise.

The checker's relative names are intentionally narrower than the native path grammar. The path library should enforce path lexical safety; the checker's slug, glob and approved-fixture policies remain caller-level refinements. The workflow is a credible initial integration without introducing a separate example application.

> Changed on 2026-12-22 ("Portable names"). Where the list above says portable names, read the conversion of a relative Windows path with `posix.fromWin32`.

### Status of evidence

The proposed laws are proved for explicitly stated carriers. The Node observations were executed locally against v26.6.0. The system-filepath counterexamples follow from its published source, without executing that package. Library comparisons are based on linked primary references and published package documentation, with uncertain law suites and the conflicting path-ts descriptions called out. Runtime probes against third-party libraries, Windows execution, a TypeScript implementation/type-check exercise, and a full dependency audit remain future engineering work. This research was originally performed in the Skills repository before Hodos was initialized.

> Out of date on 2026-12-22. The TypeScript implementation exists and is type-checked, and its tests run the laws. The library tests have passed on GitHub's Windows runners, which does not yet test what Windows does with a name. The sources of @simspace/trout, `strong-path` and @synstack/path were read that day, and none of them was run. Windows itself has been tested since 2026-12-23, and [Windows names](windows-names.md) has the results.
