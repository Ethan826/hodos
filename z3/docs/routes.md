# Typed URL routes

A web program uses the address of a page twice. It writes links such as
`/users/7/orders?page=2`, and it reads the user and the page number out of each
request. With `hodos-path/routes` you describe the address once, as a value called
a route, and use that route both to write the links and to read the requests.

To run a program from this page, install Hodos and save the program as `try.mts`,
as the [README](../README.md#installation) describes.

## Write a link and read a request with one route

A shop lists the orders of a user, a few on each page. For each request, the
program reads which user and which page the visitor wants, and makes the link to
the next page. The visitor of the last address wrote `me` where the number of a
user belongs:

```ts
import * as Routes from "hodos-path/routes";

const orders = Routes.route(
  ["users", Routes.param("userId", Routes.integer), "orders"],
  { page: Routes.optional(Routes.integer) },
);

const show = (url: string) => {
  const request = Routes.safeParse(orders, url);
  if (!request.success) return "No such page";
  const { path, query } = request.data;
  const page = query.page ?? 1;
  const next = Routes.safeRender(orders, { path, query: { page: page + 1 } });
  const link = next.success ? next.data : "none";
  return `user ${path.userId}, page ${page}, next: ${link}`;
};

console.log(show("/users/7/orders?page=2"));
console.log(show("/users/7/orders"));
console.log(show("/users/me/orders"));
```

```text
user 7, page 2, next: /users/7/orders?page=3
user 7, page 1, next: /users/7/orders?page=2
No such page
```

`route` describes the address. `safeParse` reads a URL and gives the values, and
`safeRender` writes a URL from values. Both return a result, so check `success`
before you use `data`.

TypeScript knows the values from the route: `path.userId` is a number, and
`query.page` is a number or absent. If you write `path.userID`, or pass the text
`"7"` to `safeRender`, the program does not compile.

## Describe a URL

The first argument of `route` is the path, as a list that reads like the URL. A
text in the list is a name that never changes. `param` is for a part that changes,
called a parameter. You give each parameter a name and a conversion, such as
`integer`, which says what values it can have and how Hodos writes them.

The second argument is an object that describes the query, the part of the URL
after `?`. It has a conversion for each parameter. Leave it out if the page has no
query. This route is for a search page:

```ts
import * as Routes from "hodos-path/routes";

const search = Routes.route(["search"], {
  words: Routes.text,
  inStock: Routes.optional(Routes.boolean),
  color: Routes.optional(Routes.list(Routes.oneOf("red", "green", "blue"))),
});

const write = (query: Routes.RouteInput<typeof search>["query"]) =>
  console.log(Routes.safeRender(search, { query }));

write({ words: "cups & plates" });
write({ words: "cups", inStock: true, color: ["red", "blue"] });
```

```text
{ success: true, data: '/search?words=cups%20%26%20plates' }
{
  success: true,
  data: '/search?words=cups&inStock=true&color=red&color=blue'
}
```

A parameter of the query is required unless you put `optional` around its
conversion. Use `list` for a parameter that can occur several times, such as
`color` here. You cannot use either in the path, because there each parameter has
to occur once.

Hodos writes `color=` for an empty list and nothing for an absent one, so your
program can tell the two apart. An item of a list cannot be an empty text, because
that would also be written `color=`.

These conversions come with Hodos:

| Conversion | Value | In the URL |
| --- | --- | --- |
| `text` | a text | the same text |
| `integer` | a whole number up to `Number.MAX_SAFE_INTEGER`, or the same below zero | `42`, `-3` |
| `number` | any finite number | `1.5` |
| `boolean` | `true` or `false` | `true`, `false` |
| `oneOf("edit", "view")` | one of the values that you list | `edit` |
| `instant` | a `Date` | `2027-03-01T00:00:00.000Z` |
| `pair(integer, text)` | two values, such as `[1, "a"]` | `1,a` |

The values of one `oneOf` are all texts, all numbers, or all booleans.

The table shows the text before Hodos escapes it. In the URL, the comma of a pair
is `%2C`, and the colons of a date are `%3A`.

`route` describes an address with no slash at the end. For the address `/users/`,
use `withTrailingSlash(route(["users"]))`. Hodos treats `/users` and `/users/` as
two addresses, so the route of one does not read the other.

## Write a URL

Pass each value to `safeRender` as it is, because Hodos does all the escaping. The
result has only the path and the query. To make a whole address, for example for a
mail, give the result to `URL`:

```ts
import * as Routes from "hodos-path/routes";

const city = Routes.route(["cities", Routes.param("name", Routes.text)]);

const show = (name: string) => {
  const link = Routes.safeRender(city, { path: { name } });
  console.log(
    link.success ? new URL(link.data, "https://shop.example").href : link.error,
  );
};

show("São Paulo");
show("Paris?");
show("../admin");
```

```text
https://shop.example/cities/S%C3%A3o%20Paulo
https://shop.example/cities/Paris%3F
{
  code: 'InvalidPathValue',
  name: 'name',
  reason: { code: 'ForbiddenCharacter', index: 2 }
}
```

The third name would lead to another page, so Hodos refuses it. A `text` in a path
cannot be empty, `.`, or `..`, and cannot contain a slash, a backslash, or a control
character. In a query, a `text` can be empty and can contain all of these. If you
need such a value in a path, [make a conversion for
it](#put-a-slash-or-an-empty-text-in-a-path).

`safeRender` also refuses a value for a parameter that the route does not have, so
you find out about a misspelled name. There is no `render` that throws.

To make a function take only the links of one route, write them with
`safeRenderUrl`. It returns the URL with the type `RouteUrl`, which for this route
is `/users/${number}`:

```ts
import * as Routes from "hodos-path/routes";

const user = Routes.route(["users", Routes.param("userId", Routes.integer)]);

const linkToUser = (url: Routes.RouteUrl<typeof user>) =>
  `<a href="${url}">Profile</a>`;

const url = Routes.safeRenderUrl(user, { path: { userId: 7 } });
if (url.success) console.log(linkToUser(url.data));
```

```text
<a href="/users/7">Profile</a>
```

The type can include URLs that the route never writes. If the parameter is a `text`,
the type is `/users/${string}`, which also fits `/users/7/edit`. So the type does
not prove that the route accepts a URL. If your program did not write the URL, read
it first, as [the next section](#read-a-url) shows.

The type also allows a query if you pass `{}` as the second argument of `route`. For
a page with no query, leave that argument out.

## Read a URL

`safeParse` accepts only the spelling that `safeRender` writes, so each set of
values has one URL. Use `safeParseLenient` for a URL that your program did not
write, for example one from a form or from a mail. It accepts the parameters of
the query in any order, `+` for a space, and escapes that are not needed. It also
accepts parameters that the route does not have, and returns them in `unknown`.
The mail program added `utm_source` to this link:

```ts
import * as Routes from "hodos-path/routes";

const search = Routes.route(["search"], {
  words: Routes.text,
  page: Routes.optional(Routes.integer),
});

const fromMail = "/search?utm_source=mail&page=2&words=blue+cups";
console.log(Routes.safeParse(search, fromMail));

const read = Routes.safeParseLenient(search, fromMail);
if (read.success) {
  const { path, query, unknown } = read.data;
  console.log(query, unknown);
  console.log(Routes.safeRender(search, { path, query }));
}
```

```text
{ success: false, error: { code: 'UnknownParameter' } }
{ words: 'blue cups', page: 2 } [ [ 'utm_source', 'mail' ] ]
{ success: true, data: '/search?words=blue%20cups&page=2' }
```

The last line has the URL of the same page in the exact spelling. Your server can
redirect the visitor to it.

Both readers refuse these URLs:

- a parameter of the route that occurs twice and is not a `list`
- a bad value of an optional parameter, such as `page=two`. A browser sends
  `page=` for a field of a form that the visitor left empty, and an integer cannot
  be empty, so both readers refuse that too
- a URL with another path, such as `/Search` for a route that has `/search`
- a URL with a server or a `#` in it

`parse` and `parseLenient` do the same work and give the values directly. They
throw an `Error` for a URL that they refuse, and its `cause` is the failure.

### Which text to read

Give Hodos the path and the query as the visitor sent them. In a server made with
`node:http` that is `request.url`, and in Express it is `request.originalUrl`.

If your framework gives you a standard `Request`, its `url` is a whole address.
Take the path and the query out of it:

```ts
import * as Routes from "hodos-path/routes";

const user = Routes.route(["users", Routes.param("userId", Routes.integer)]);

const request = new Request("https://shop.example/users/7");
const { pathname, search } = new URL(request.url);
console.log(Routes.safeParse(user, pathname + search));
```

```text
{ success: true, data: { path: { userId: 7 }, query: {} } }
```

If you have the text that the visitor sent, pass it to Hodos directly. `URL` turns
`/users/../admin` into `/admin`, and Hodos can refuse the `..` only if it sees it.

To decide whether a visitor may see a page, use the values that Hodos gives you. A
check of the raw text can miss another spelling of the same URL, such as
`/%61dmin` for `/admin`.

## Make your own conversions

If the conversions of Hodos do not fit a value, start from the closest one and
pass `transform` two functions. `read` checks or changes the value from the URL.
It returns `{ success: true, data }`, or `{ success: false, error }` with a short
text that says what you expected. `write` turns `data` back into the value that
`read` got.

Here the number of a user has to be positive. It also gets its own type, `UserId`,
so that TypeScript refuses the number of an order in its place:

```ts
import * as Routes from "hodos-path/routes";

type UserId = number & { readonly kind: "UserId" };
const isUserId = (id: number): id is UserId => id > 0;

const toUserId = Routes.transform({
  read: (id: number) =>
    isUserId(id)
      ? { success: true, data: id }
      : { success: false, error: "a positive whole number" },
  write: (id: UserId): number => id,
});

const user = Routes.route([
  "users",
  Routes.param("userId", toUserId(Routes.integer)),
]);

console.log(Routes.safeParse(user, "/users/7"));
console.log(Routes.safeParse(user, "/users/-7"));
```

```text
{ success: true, data: { path: { userId: 7 }, query: {} } }
{
  success: false,
  error: {
    code: 'InvalidPathValue',
    name: 'userId',
    expected: 'a positive whole number'
  }
}
```

`integer` has already read the number, so `read` only checks it. If no conversion
of Hodos is close to what you need, pass the two functions to `conversion`. Its
`read` gets the text of the parameter, and its `write` returns that text.

Your functions have to follow three rules:

- `read` undoes `write`. If you write a value and read the text, you get the same
  value.
- `read` returns a result for every text, because a visitor can send any text. If
  it throws, so does `safeParse`. A call such as `decodeURIComponent("%")` throws.
- The result depends only on the argument, and the functions change nothing
  outside.

`safeRender` refuses a value whose text `read` refuses, but not one that comes
back changed. To find such values, use `conversionFaults` in a test. It writes
each value, reads it again, and lists those that changed or were refused. This
conversion loses part of a price:

```ts
import * as Routes from "hodos-path/routes";

const price = Routes.conversion<number>({
  read: text => ({ success: true, data: Number(text) }),
  write: value => value.toFixed(2),
});

console.log(Routes.conversionFaults(price, [1, 2.5, 1.005]));
```

```text
[ { problem: 'changed', value: 1.005, read: 1 } ]
```

`conversionFaults` compares dates by their time and lists item by item, but any
other objects with `===`. If your `read` makes such an object, the value is listed
as changed even when nothing was lost. To prevent that, pass a third argument: a
function that says whether two values are the same.

### Accept only some dates

`oneOf` does not take dates. For a fixed set of dates, use `instant` and check in
`read` whether the date is one of yours. This shop has a page for each of its two
sales:

```ts
import * as Routes from "hodos-path/routes";

const sales = [Date.parse("2027-03-01"), Date.parse("2027-09-01")];

const toSale = Routes.transform({
  read: (day: Date) =>
    sales.includes(day.getTime())
      ? { success: true, data: day }
      : { success: false, error: "the first day of a sale" },
  write: (day: Date) => day,
});

const sale = Routes.route([
  "sales",
  Routes.param("start", toSale(Routes.instant)),
]);

const show = (day: string) =>
  console.log(Routes.safeRender(sale, { path: { start: new Date(day) } }));

show("2027-03-01");
show("2027-03-02");
```

```text
{ success: true, data: '/sales/2027-03-01T00%3A00%3A00.000Z' }
{
  success: false,
  error: {
    code: 'InvalidPathValue',
    name: 'start',
    expected: 'the first day of a sale'
  }
}
```

### Put a list into one parameter

`list(integer)` writes `ids=7&ids=12`. If another program expects all the numbers
in one parameter, as in `ids=7,12`, write a conversion for the whole list:

```ts
import * as Routes from "hodos-path/routes";

const writeIds = (ids: ReadonlyArray<number>) => ids.join(",");

const readIds = (text: string) =>
  text === "" ? [] : text.split(",").map(Number);

const idList = Routes.conversion<ReadonlyArray<number>>({
  read: text => {
    const ids = readIds(text);
    return ids.every(Number.isSafeInteger) && writeIds(ids) === text
      ? { success: true, data: ids }
      : { success: false, error: "whole numbers with commas between them" };
  },
  write: writeIds,
});

const compare = Routes.route(["compare"], { ids: idList });

const show = (url: string) => {
  const read = Routes.safeParseLenient(compare, url);
  console.log(
    read.success ? read.data.query.ids : Routes.describeFailure(read.error),
  );
};

console.log(Routes.safeRender(compare, { query: { ids: [7, 12] } }));
show("/compare?ids=7,12");
show("/compare?ids=7,,12");
console.log(Routes.conversionFaults(idList, [[], [7], [7, 12]]));
```

```text
{ success: true, data: '/compare?ids=7%2C12' }
[ 7, 12 ]
The query parameter "ids" is wrong. Expected whole numbers with commas between them.
[]
```

Hodos writes the comma as `%2C`, and `safeParse` accepts only that spelling. Use
`safeParseLenient` if the other program writes a plain comma.

`read` writes the numbers again and compares the two texts. Without that check, it
would read `7,,12` as 7, 0, and 12, because `Number("")` is 0.

The list can be empty in a query. In a path, Hodos refuses the empty text that
this conversion writes for it.

### Put a slash or an empty text in a path

A program shows the folders of a project, such as `docs/img`, and calls the top
folder by the empty text. A `text` in a path cannot contain a slash or be empty.
This conversion puts a `~` in front of every folder, so that the text is never
empty. It writes `~1` for a slash and `~0` for a `~`, as [JSON
Pointer](https://www.rfc-editor.org/rfc/rfc6901#section-3) does:

```ts
import * as Routes from "hodos-path/routes";

const writeFolder = (folder: string) =>
  "~" + folder.replaceAll("~", "~0").replaceAll("/", "~1");

const readFolder = (text: string) =>
  text.slice(1).replaceAll("~1", "/").replaceAll("~0", "~");

const folderName = Routes.conversion<string>({
  read: text => {
    const folder = readFolder(text);
    return writeFolder(folder) === text
      ? { success: true, data: folder }
      : { success: false, error: "a folder" };
  },
  write: writeFolder,
});

const files = Routes.route(["files", Routes.param("folder", folderName)]);

const show = (folder: string) =>
  console.log(Routes.safeRender(files, { path: { folder } }));

show("docs/img");
show("");
console.log(Routes.safeParse(files, "/files/~docs~1img"));
console.log(Routes.conversionFaults(folderName, ["", "a/b", "~1", "~/~0"]));
```

```text
{ success: true, data: '/files/~docs~1img' }
{ success: true, data: '/files/~' }
{ success: true, data: { path: { folder: 'docs/img' }, query: {} } }
[]
```

With this conversion, a visitor can also send `../secret`. Before you use the
folder to open a file, check it, for example with
[`posix.parse`](../README.md#parse-reads-a-path-and-render-writes-it), which
refuses `..`.

## Join two routes

If several addresses start in the same way, describe the start once and join the
rest to it with `append`. The new route has the query parameters of both:

```ts
import * as Routes from "hodos-path/routes";

const user = Routes.route(["users", Routes.param("userId", Routes.integer)], {
  language: Routes.optional(Routes.text),
});
const list = Routes.route(["orders"], {
  page: Routes.optional(Routes.integer),
});

const orders = Routes.append(user, list);
const path = { userId: 7 };
const query = { language: "pt", page: 2 };
console.log(Routes.safeRender(orders, { path, query }));

const withoutLanguage = Routes.append(Routes.withoutQuery(user), list);
console.log(Routes.safeRender(withoutLanguage, { path }));
```

```text
{ success: true, data: '/users/7/orders?language=pt&page=2' }
{ success: true, data: '/users/7/orders' }
```

`withoutQuery` gives the same route with no query parameters.

You cannot join two routes if the first ends with a slash, or if the paths of
both, or the queries of both, have a parameter of the same name. TypeScript
refuses such a call if it knows the names, and `append` throws.

In the `pipe` of Effect or fp-ts, give `append` only the second route, as in
`pipe(user, append(list))`.

## Use a route with your router

A router chooses the function that answers a request. Many routers take a pattern
such as `/users/:userId`, and `pattern` makes one from your route. If your router
needs another form, make it from `parts`, which gives the names of the path as
data. Next.js, for example, uses the names of folders:

```ts
import * as Routes from "hodos-path/routes";

const orders = Routes.route([
  "users",
  Routes.param("userId", Routes.integer),
  "orders",
]);

console.log(Routes.pattern(orders));

const folders = Routes.parts(orders).path.map(({ kind, name }) =>
  kind === "parameter" ? `[${name}]` : name,
);
console.log(folders.join("/"));
```

```text
/users/:userId/orders
users/[userId]/orders
```

We tried such patterns with Express, Fastify, Hono, React Router, the router of
Effect, and the standard `URLPattern`, and all of them accept them. They differ in
how they write a name such as `a b` or `é`. So `pattern` throws if a fixed name
has any character but `A` to `Z`, `a` to `z`, digits, `.`, `_`, `~`, and `-`.

In the function that the router calls, read the URL again with `safeParse` or
`safeParseLenient`. The parameters that the router found can differ from those in
the URL, and the router can accept other URLs than the route does:

- A router can ignore upper and lower case, or a slash at the end. Then your
  function gets a URL that the route refuses.
- By default, Effect's router ends the path at a `;`. A parameter there is cut, and
  a route with more names after it does not match.
- By default, Fastify and Effect's router refuse a parameter of more than 100
  characters, so your function does not get the request.
- Express drops every query parameter after the 1,000th and reports nothing.
- If the value is the text `a%2Fb`, React Router gives your function `a/b`.

In Next.js, use `safeParseLenient`. Next.js writes the query again before your
program sees it, so `safeParse` refuses a URL that Hodos wrote if a value has a
space, `~`, or `*`. If your program then redirects the visitor to the URL that
Hodos writes, Next.js changes that one too, and the redirects never end.

## Answer a URL that the route refuses

If a reader refuses a URL, `error` is an object with a `code`. The code `NoMatch`
means that the path is not that of the route. Answer with a plain 404, and write
the failure to your log. Never send it to the visitor, because it says something
about the addresses that your program has. `describeFailure` makes a sentence for
the log:

```ts
import * as Routes from "hodos-path/routes";

const orders = Routes.route(
  ["users", Routes.param("userId", Routes.integer), "orders"],
  { page: Routes.optional(Routes.integer) },
);

const answer = (url: string) => {
  const request = Routes.safeParse(orders, url);
  if (request.success) return "200 OK";
  console.log("log:", Routes.describeFailure(request.error));
  switch (request.error.code) {
    case "NoMatch":
    case "InvalidPathValue":
      return "404 Not Found";
    default:
      return "400 Bad Request";
  }
};

console.log(answer("/users/7/invoices"));
console.log(answer("/users/me/orders"));
console.log(answer("/users/7/orders?page=two"));
```

```text
log: The URL differs from the route at name 3.
404 Not Found
log: The path parameter "userId" is wrong. Expected a whole number.
404 Not Found
log: The query parameter "page" is wrong. Expected a whole number.
400 Bad Request
```

`InvalidPathValue` means a bad value in the path, as in `/users/me/orders`. We
answer 404 there too, since there is no such user. Keep the `default`, because a
later version of Hodos can add a code.

The fields of a failure say where the mistake is:

```ts
import * as Routes from "hodos-path/routes";

const edit = Routes.route(
  ["users", Routes.param("userId", Routes.integer), "edit"],
  { page: Routes.integer, tab: Routes.oneOf("name", "photo") },
);

const show = (url: string) => {
  const request = Routes.safeParse(edit, url);
  if (!request.success) console.dir(request.error, { depth: null });
};

show("/users/7/view");
show("/users/7");
show("/users/7/edit?tab=age");
```

```text
{ code: 'NoMatch', problem: 'otherName', position: 2 }
{ code: 'NoMatch', problem: 'tooShort', position: 2 }
{
  code: 'InvalidQuery',
  failures: [
    { code: 'MissingParameter', name: 'page' },
    {
      code: 'InvalidValue',
      name: 'tab',
      expected: 'one of the listed values'
    }
  ]
}
```

`position` counts the names of the path from 0. In the first URL, name 2 is
`view`, and the route has `edit` there. In the second, name 2 is missing. The
sentences of `describeFailure` count from 1. `InvalidQuery` has a list with every
parameter of the route that is missing or wrong.

The only text that a failure repeats from a URL is a name `.` or `..`. So a
visitor cannot use it to put other text into your log, unless your own conversion
copies the input into its `error`.

`route`, `append`, and `pattern` throw if a route is described wrongly, for example
with the fixed name `..`. If you describe your routes at the top of a file, you
see the error when the program starts. If the names come from a file or another
program, use `safeRoute`, `safeAppend`, and `safePattern`, which return the
failure.

## Use routes with Effect, neverthrow, or fp-ts

Each of these libraries has its own type for a result, and Hodos has an entry for
each that returns it. The functions there that read and write URLs have the names
from this page without `safe`, so `parse`, `render`, and `renderUrl` return a result.
`route`, `append`, and `pattern` still throw. `safeRoute`, `safeAppend`, and
`safePattern` are only in `hodos-path/routes`.

With [Effect](https://effect.website):

```ts
import { Console, Effect, pipe } from "effect";
import * as Routes from "hodos-path/effect/routes";

const user = Routes.route(["users", Routes.param("userId", Routes.integer)]);

const show = (url: string) =>
  pipe(
    Routes.parse(user, url),
    Effect.fromResult,
    Effect.map(({ path }) => `user ${path.userId}`),
    Effect.catchTag(["NoMatch", "InvalidPathValue"], () =>
      Effect.succeed("404 Not Found"),
    ),
    Effect.flatMap(Console.log),
  );

await Effect.runPromise(show("/users/7"));
await Effect.runPromise(show("/users/me"));
```

```text
user 7
404 Not Found
```

`catchTag` handles the two failures that get a 404. The others are still in the
type of the program, as errors that nobody has handled yet.

With [neverthrow](https://github.com/supermacro/neverthrow):

```ts
import * as Routes from "hodos-path/neverthrow/routes";

const user = Routes.route(["users", Routes.param("userId", Routes.integer)]);

const show = (url: string) =>
  Routes.parse(user, url).match(
    ({ path }) => `user ${path.userId}`,
    () => "No such page",
  );

console.log(show("/users/7"));
console.log(show("/users/me"));
```

```text
user 7
No such page
```

With [fp-ts](https://github.com/gcanti/fp-ts), pass the route first and the URL in
a second call, or in a `pipe` as here:

```ts
import * as E from "fp-ts/lib/Either.js";
import { pipe } from "fp-ts/lib/function.js";
import * as Routes from "hodos-path/fp-ts/routes";

const user = Routes.route(["users", Routes.param("userId", Routes.integer)]);

const show = (url: string) =>
  pipe(
    url,
    Routes.parse(user),
    E.match(
      () => "No such page",
      ({ path }) => `user ${path.userId}`,
    ),
  );

console.log(show("/users/7"));
console.log(show("/users/me"));
```

```text
user 7
No such page
```

In the results for Effect and fp-ts, a failure has `_tag` in place of `code`. If
`route`, `append`, or `pattern` throws, the `cause` of the `Error` has a `code` in
every entry.

## What routes do not do

- Hodos does not choose one of several routes for a URL. Use a router for that.
- A parameter is always one whole name of the path. You cannot describe the rest
  of a path with one parameter, or `/lisbon-porto` with two.
- There are no default values. Give the default where you use the value, as in
  `query.page ?? 1`.
- You cannot describe a server, `https:`, or the part after `#`.
- `write` in your own conversion cannot refuse a value. Refuse it in `read`, and
  `safeRender` refuses it too, because it reads each value back.
- `parts` does not give the parameters of the query.

You cannot swap the library [trout](https://gitlab.com/simspace-oss/trout) for
Hodos without changing your code, but you can do everything with Hodos that you
need from trout.
