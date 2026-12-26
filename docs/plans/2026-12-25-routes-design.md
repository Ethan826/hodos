# Typed URL routes: design

Status: approved by the owner on 2026-12-25, after a builder's check and an adversarial review. The owner approved some changes later that day, after a trial of the core. The text below has them, and the section "Changes after the trial" lists them. Nothing here is built. It is for the release after 1.0.0.

## What this is for

A program describes a URL once, such as `/users/:user_id/reports?page=2`. From that one description Hodos builds the URL from typed values, reads a URL back into them, and
gives a router its pattern. The owner decided on 2026-12-22 that Hodos will do every job of `@simspace/trout`, and on 2026-12-25 that it must not lose data without saying so.

Assumed, and told to the owner: the first use is links that a program writes and people then share.

- Goals: one description for both directions; a value is written so that it reads back the same, or is refused; every refusal is data with a reason.
- Not goals: servers, schemes and fragments; choosing one of several routes; default values; parameters for the rest of a path; copying trout's API.
- It fails if a caller has to know about percent-encoding, or if two different values can write one URL.

## What a caller sees

```ts
import { append, integer, list, optional, param, parse, parseLenient, pattern, route, safeRender, text } from "hodos-path/routes";
import type { RouteValues } from "hodos-path/routes";

const user = route(["users", param("user_id", integer)]);
const reports = append(user, route(["reports"], { page: optional(integer), tag: optional(list(text)) }));

pattern(reports); // "/users/:user_id/reports"
safeRender(reports, { path: { user_id: 7 }, query: { page: 2, tag: ["a", "b"] } });
// { success: true, data: "/users/7/reports?page=2&tag=a&tag=b" }
parse(reports, "/users/7/reports?page=2").path.user_id; // 7, a number
parseLenient(reports, "/users/7/reports?utm_source=mail&page=2").unknown; // [["utm_source", "mail"]]
type Values = RouteValues<typeof reports>;
```

### Describing a route

- `route(path, query?)`. The path is a list of fixed names and parameters. The query is an object from names to conversions, in the order in which they are written. Both are copied, so
  a later change to the caller's list or object does not change the route.
- `withTrailingSlash(route)` gives the same route with a slash at the end. A route has none otherwise. The route `/`, which is `route([])`, stays as it is.
- `append(first, second)` joins two routes and keeps the query parameters of both. `first` must not have a trailing slash. The result ends as `second` does.
  Like the `append` for paths, it has a second form for a pipe: `pipe(first, append(second))`.
- `withoutQuery(route)` drops the query parameters. trout does this whenever a route is extended.
- `route`, `append` and `pattern` throw when the description is wrong, because it is part of the program and not input. `safeRoute`, `safeAppend` and `safePattern` return the failure.
- `route` takes only literal names, and TypeScript refuses an empty name, `.`, `..`, a slash, a parameter name of the wrong form, digits only, and a repeated name. The other rules are
  checked when the program runs. `safeRoute` also takes names of type `string`, and the values of such a route have a loose type.
- A description is refused for: a fixed name that `url.segment` refuses; a path parameter whose name is not `[A-Za-z_][A-Za-z0-9_]*`; a query name that is empty, all digits or has
  half of a surrogate pair; a name that every object has, such as `__proto__` or `constructor`; a query that is not a plain object; a name used twice in the path, or twice in the query;
  and a conversion in the wrong place. One name may be in both the path and the query, because the values are apart.
- `optional` and `list` are for the query only. `list(optional(x))`, `list(list(x))` and `optional(optional(x))` are refused. In a path, each text of `oneOf` must be a valid name.
- Names are compared exactly. Two spellings of `é` in Unicode are two names.

### Conversions

| Conversion | Value | Text | Refuses, in both readers |
| --- | --- | --- | --- |
| `text` | string | as it is | Half of a surrogate pair. In a path, whatever `url.segment` refuses: empty text, `.`, `..`, a slash, a backslash, a control character |
| `integer` | number | `42`, `-3` | `042`, `+1`, `1.0`, `1e3`, and anything outside JavaScript's safe integers |
| `number` | number | what `String` writes | Any other spelling, `NaN`, `Infinity` |
| `boolean` | boolean | `true`, `false` | Anything else |
| `oneOf("edit", "view")` | those texts, as a union type | as it is | Anything else |
| `instant` | `Date` | what `toISOString` writes | Any other spelling, so also `2020-02-30T...`, and an invalid `Date` |
| `list(x)` | read-only array | the name repeated | An item written as empty text |
| `optional(x)` | the value, or no key | nothing when absent | What `x` refuses |
| `conversion({ read, write })` | the caller's type, without `undefined` | the caller's text | What `read` refuses |

- `read` takes text and returns `{ success: true, data }` or `{ success: false, error }`, where `error` is a short text such as `"a postcode"`, saying what was expected. `write`
  returns text. Hodos does all escaping. Both functions must be pure. An exception from them reaches the caller of Hodos.
- `read` must undo `write`. Hodos cannot check that, because it cannot compare the caller's values. `conversionFaults(conversion, values, equals?)` does it in the caller's tests. It
  returns each value that could not be written or that changed, with the reason. It compares arrays by item, dates by time and everything else with `===`, unless `equals` is given.
- The value `undefined` means absent. A `read` that gives `undefined` is refused.
- An empty list is written `tag=`, and an absent optional list is not written. That is why an item cannot be empty text. A required list that is absent is a failure.
- `0` and `-0` are the same value and are written `0`.
- A form in a browser sends `page=` for a field left blank. For an optional integer that is a bad value, and both readers refuse it.

### Writing

`safeRender(route, { path, query })`, with no form that throws, as for `NativePaths`: a reader does not expect a writer to fail. `path` or `query` can be left out when nothing in it is
required. An optional value can be left out or be `undefined`, with and without TypeScript's `exactOptionalPropertyTypes`. When a URL is read, an absent value has no key. So there are two
types, `RouteInput` for writing and `RouteValues` for reading.

- The values are in plain objects, whose prototype is `Object.prototype` or nothing. An instance of a class is refused, because its getters would be missed. So is an object from another
  frame of a page, which has another `Object.prototype`.
- A value for a name that the route does not declare is refused. Otherwise it would disappear.
- Each value is checked for its type, written, read by its own conversion and written again. It is refused if a step fails or the two texts differ.
- Path names go through `url.segment` and `url.render`. In the query everything except `A-Z a-z 0-9 - . _ ~` is escaped, so a space is `%20` and a plus is `%2B`. No parameters means no
  `?`.

### Reading

| In the URL | `parse` | `parseLenient` |
| --- | --- | --- |
| A parameter that the route does not know | Refused | Given back in `unknown`, a list of pairs in the order of the URL, with repeats |
| In the query: another order, needless or lowercase escapes, raw `é` or `;`, empty pieces such as `&&`, a lone `?` | Refused | Accepted |
| In the path: what `url.parseLenient` accepts, such as `%61` or a raw `@`. A raw `é` is refused, as it is there | Refused | Accepted |
| `+` in the query | Refused | A space |
| `?a` with no `=` | Refused | Empty text, or an empty list |
| A declared name twice, and no list | Refused | Refused |
| A bad value of an optional parameter | Refused | Refused |
| A broken escape, bytes that are not UTF-8, `#`, a raw ASCII control character | Refused | Refused |
| A server or scheme, another case, a wrong slash at the end | Refused | Refused |

`parse` is `parseLenient`, then writing the values again, then comparing the two texts. It succeeds only if nothing is in `unknown` and the texts are equal. Both have a `safe` form. A
server that wants to redirect to the exact URL reads with `parseLenient` and writes `path` and `query` again.

### Failures

Tagged data, as everywhere in Hodos: `code` in the main entry and for neverthrow, `_tag` for Effect and fp-ts.

| When reading | Fields | Meaning |
| --- | --- | --- |
| `NotText` | none | The URL is not a text. TypeScript refuses such a call, but a value of type `any` can reach it |
| `NoMatch` | none | A valid URL of another route: another fixed name, number of names, or slash at the end. A server answers 404 |
| `InvalidPath` | `reason`, the failure of `url.parseLenient` | The path is not a URL path that Hodos reads |
| `InvalidPathValue` | `name`, `expected` | This route, with a bad value in the path |
| `InvalidQuery` | `failures`, a list with at least one | All faults of declared parameters: `MissingParameter`, `RepeatedParameter`, `EmptyItem` and `InvalidValue`, each with `name`, and the last with `expected`. For a list, only the first bad item is reported, with its `position` |
| `Fragment`, `ControlCharacter`, `InvalidEncoding` | `index` in the text | The text is not a path and query. `InvalidEncoding` is also for half of a surrogate pair in the query |
| `UnknownParameter` | none | From `parse` only. `parseLenient` gives the parameters |
| `OtherSpelling` | none | From `parse` only. Hodos writes the values in another way, or a conversion of the program cannot write what it read |

| When writing | Fields |
| --- | --- |
| `InvalidValues` | `part`, for something that is not a plain object of values |
| `UndeclaredValue` | `part`, `name` |
| `InvalidPathValue` | `name`, and `expected` or the `reason` of `url.segment` |
| `InvalidQuery` | `failures`, as above: `MissingValue`, `EmptyItem`, `UnwritableValue`. The last two have a `position` for an item of a list |

One failure is reported, the first in this order: `NotText`, `Fragment`, `ControlCharacter`, `InvalidPath`, `NoMatch`, `InvalidPathValue`, `InvalidEncoding`, `InvalidQuery`,
`UnknownParameter`, `OtherSpelling`. `name` is always a name that the program declared or passed. No
failure has text from the URL, as the rest of the library promises, so none leaks into a log. The caller's own `expected` text is the caller's concern. `describeFailure(failure)` gives a
sentence for a person.

A wrong description fails with `InvalidDescription` (the path is not a list, or the query is not a plain object, as `part` says), `InvalidFixedName` (with `name` and `reason`),
`InvalidParameterName`, `RepeatedName`, `MisplacedConversion` (each with `name`) or `EndsWithSlash`.

### Routers

`pattern(route)` gives `/users/:user_id`, as a literal type, which Express, Fastify, Hono, React Router, Effect and URLPattern accept. A route with a trailing slash has one in its
pattern. The pattern is refused (`NoCommonPattern`) if a fixed name has a character outside
`A-Z a-z 0-9 . _ ~ -`, because each router needs another escape for it. `parts(route)` gives the fixed names, the parameter names and the trailing slash as data, for Next.js and other formats.

### The other entries

Routes and conversions are the same values in all four entries, so a route made with one can be used with another. A caller's `read` returns `{ success, data }` everywhere. `parse`,
`parseLenient` and `render` return the result type of the entry's library, with no `safe` forms, as in today's adapters. `route`, `append` and `pattern` still throw there, and
`checkedRoute`, `checkedAppend` and `checkedPattern` return a result. For fp-ts the route comes first: `parse(route)(text)`.

## Approaches

The owner chose A on 2026-12-25.

| | For | Against |
| --- | --- | --- |
| A. A list that reads like the URL | Joins with `append`, as paths do. A route is plain data, so a pipeable layer can come later | The query is an object, so names of digits have to be refused |
| B. A pipeline, as in trout | Easiest to move trout code to | Longer. Adds steps and does not join two finished routes |
| C. A pattern in one string | Shortest | Names each parameter twice, and the compiler has to take the text apart |

For the exact reader: a second parser with strict rules was the other way. Writing again and comparing needs one parser, and gives the second law below for every conversion.

## Provenance

| Part | Source | Fidelity |
| --- | --- | --- |
| One value for both directions, conversions as two functions | PureScript routing-duplex 0.7.0; tapir; endpoints4s | Adapted: the writer can refuse, and an optional parameter with a bad value fails |
| Lenient reader and exact reader | Quotient lenses (Foster and others, 2008); `parse` and `parseLenient` in Hodos | Faithful |
| Laws of reading and writing | Prism laws; Rendel and Ostermann 2010 | Faithful for the built-in conversions |
| Route paths join as lists | Free monoid, docs/research.md section 2 | Faithful |
| Repeated name for a list, `%20`, unreserved characters | OpenAPI 3.2 `form` with `explode`; RFC 6570; RFC 3986 | Faithful |
| Lenient query rules | WHATWG URL, form parsing | Adapted: broken escapes, a repeat, `#` and control characters are refused |
| `tag=` for an empty list | None found. RFC 6570 writes an empty list as nothing | Invented, because the owner needs to tell the two apart |
| Refused names, `unknown` as pairs | Published advisories, 398 for 59 npm packages, of which the relevant 190 titles and 14 descriptions were read | Adapted |
| Reading each value back before it is written | None found | Invented, from the laws |

## Restrictions

| Restriction | Why it should be harmless | What it cannot express |
| --- | --- | --- |
| A list item cannot be empty text | Leaves `tag=` for the empty list | `tag=&tag=a` |
| Query names of digits only | JavaScript moves them to the front of an object | `?1=x` |
| Path parameter names are identifiers without `$` | The common subset of the routers | `:user-id` in Hono |
| One parameter is a whole name | Two in one name led to slow patterns (CVE-2024-45296) | `/:from-:to`, except with an own conversion |
| Texts in a path are `url.segment` names | A slash or `..` changes the path | A title with a slash, except in the query |
| `parse` refuses `utm_source` | It is the exact reader | Use `parseLenient` |
| Names such as `constructor` | An absent value would read as a function | `?constructor=x`, which `parseLenient` gives in `unknown` |
| Values only in plain objects | Getters of a class would be missed | Values in a class instance, until they are copied |

## Claims

Checked with a model on bounded inputs: 8.2 million checks and no failure. The model and its checks are throwaway code and are not in the repository.

- Queries: `/u?` followed by at most 5 of 15 tokens. A second set has at most 6 of 10 other tokens. The route has a required text, an optional list and an optional integer.
- Paths: `/` or `/u/` followed by at most 4 of 17 tokens. The parameter is a text or an integer. The route is tried with a slash at the end and without one.
- Writing: 6 conversions with 2 to 20 values each. Every conversion is tried alone, as optional, and in lists of at most 2.
- Joining: all triples of 17 small routes. About 100 single cases cover the edges.
- The checks decide what is right with a regular expression, `URL` and `URLSearchParams`, and never with the model's reader. Each of 24 deliberate bugs in the model makes them fail.
- Types: the compiler refused 18 of 18 wrong uses and accepted the right ones, on TypeScript 5.4.5, 6.0.3 and 7.1.2, with `exactOptionalPropertyTypes` on and off.

"Lawful" means that `read` undoes `write`, and that both are pure. The built-in conversions are lawful.

| Claim | Backing |
| --- | --- |
| 1. What is written reads back as the same values, for lawful conversions | Model, for the built-in ones |
| 2. What `parse` accepts is written as the same text, for pure conversions | By construction, and model |
| 3. `parse` accepts exactly the texts that Hodos writes, for lawful conversions | Model, against a regular expression and a second writer |
| 4. In the query, `parseLenient` accepts what `URLSearchParams` reads, less the refusals in the table, with the same values | Model |
| 5. What `parse` accepts, `parseLenient` accepts, with the same values and nothing unknown | Model |
| 6. What `parseLenient` accepts can be written, and reads exactly as the same values, for lawful conversions | Model, for the built-in ones |
| 7. Two different values never write one URL, for lawful conversions | Model, for the built-in ones |
| 8. `append` is associative, refusals included. `route([])` changes nothing on the left, nor on the right of a route with no trailing slash | Model |
| 9. Writing a joined route joins the lists of names and the lists of parameters | Model |
| 10. With an `http` or `https` base, `new URL` keeps a written text as it is, and the text never names a server | Model |
| 11. The safe functions do not throw, except for an exception from the caller's functions or getters, and for a text longer than JavaScript allows | Model, for 20 or so wrong values. Argument for the rest |
| 12. Reading and writing take time in proportion to the text and the route, apart from a sort | Five shapes: 25,000 repeats took 0.15 s and 200,000 took 0.84 s. Growth tests, as for paths |
| 13. Six routers accept the pattern | Run with the packages on 2026-12-25: Express 5.3.0, Fastify 5.12.10, Hono 5.0.5, React Router 8.5.5, Effect 4.2.2 and URLPattern |

A conversion that is not lawful can lose data. With two decimals, 1.005 is written `1.00` and reads as 1. `conversionFaults` finds that.

## Reviews

A builder asked ten questions. A second reviewer tried to break the first draft and its model. It could not break the round trip of the built-in conversions, and no open redirect, change
of path, prototype pollution or slow parsing was found. What it did find is fixed above, and each case is now a check:

- Values for undeclared names, in class instances and inherited ones were dropped when writing.
- `{ __proto__: text }` was accepted and lost, and an absent parameter named `constructor` read as a function.
- Wrong values such as `null` made the safe functions throw.
- A route changed when the caller changed the list that it was made from.
- Claims 6, 7, 9 and 10 were too broad. The table was wrong about a raw `é` in a path.
- The checks missed all 12 of the reviewer's deliberate bugs. The present ones notice bugs of those kinds.

Not tried: browser forms, and proxies in front of a server.

## Beyond Hodos

A server that decodes twice, and a router that ignores case or a slash at the end, can still read a URL in another way. From the routers' sources: Fastify and Effect refuse a parameter of
more than 100 characters by default, and React Router gives `/` for `%252F`, so the text `a%2Fb` arrives as `a/b`. The documentation says to use `parse`, or the values that were read,
for access decisions, and never the raw text beside `parseLenient`.

Running the frameworks on 2026-12-25 showed three more:

- Next.js writes the query again before the program sees it. `parse` then refuses URLs that Hodos wrote, if a value has a space, `~` or `*`, and a program that redirects whenever `parse`
  fails would redirect for ever. There, use `parseLenient`.
- Effect's router cuts a parameter at `;` by default.
- Express drops every query parameter after the 1,000th, without notice. `parse` on `req.originalUrl` does not.

## Left out of trout's list

- Two values in one parameter. Two parameters are clearer, and an own conversion can do it.
- A fixed set of numbers or booleans. `oneOf` takes texts, and an own conversion does the rest.
- The type of the built URL, such as `"/edit" | "/view"`. `safeRender` gives `string`.

## Shape of the work

A new entry, `hodos-path/routes`, so that the main entry stays small and the two functions named `append` do not meet. One `append` for both was tried on 2026-12-25. It compiles, but a mistake with two paths then gets
an error about routes, and joining paths cannot fail while joining routes can. The adapters follow at `hodos-path/effect/routes`,
`hodos-path/neverthrow/routes` and `hodos-path/fp-ts/routes`, each with its own result type. The rules for names and for joining go in Domain. Format reads and writes.
The public functions are in Facade. Tests: the laws as properties, the attack forms of security.md as a table, the oracle, growth tests, type tests, and the two routers that are already installed: Effect's and
`URLPattern`. The coordinator runs the other packages by hand before the release.

Left to the builder: names of internal types, the split into files, and the wording of `describeFailure`.

## Changes after the trial

A trial of the core on 2026-12-25 follows the project's rules and passes the checks above. The owner approved these changes to the first text the same day:

- `NotText`, as everywhere else in 1.0, and `InvalidDescription`. A description such as `{ __proto__: text }` now fails with the second.
- `InvalidEncoding` for half of a surrogate pair in a query, and `OtherSpelling` when a value that was read cannot be written again.
- Objects from another frame are refused. A prototype with names of its own had let a value disappear.
- Reading takes time in proportion to the text and the route, apart from a sort.
- One more file in Format may read `_tag`, for the public failures of routes.

After the review of the first session's task, the owner approved one more change the same day. A query has at most one fault for each declared parameter. If a list has bad items, the fault is that of the first one, and `EmptyItem`, `InvalidValue` or
`UnwritableValue` gives its `position`: its index among the items of that parameter, from 0. `directoryFrom` in 1.0 reports the first bad name in the same way. The owner decided against one fault for each
bad item, because whoever sends a URL could then make the failure as long as the URL.
