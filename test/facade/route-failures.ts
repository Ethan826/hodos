import type { RouteFailure } from "../../src/facade/routes/index.ts";
import {
  append,
  conversion,
  integer,
  list,
  optional,
  param,
  route,
  safeParse,
  safeParseLenient,
  safeRender,
  text,
} from "../../src/facade/routes/index.ts";
import { callWith } from "./wrong-kinds.ts";

/** One refusal: the call, its exact failure and the sentence for a person. */
export interface Refusal {
  readonly call: () => unknown;
  readonly error: RouteFailure;
  readonly sentence: string;
}

/** Puts the parts of a row together. */
export const refusal = (
  call: () => unknown,
  error: RouteFailure,
  sentence: string,
): Refusal => ({ call, error, sentence });

const user = route(["u", param("id", integer)]);
const named = route([param("name", text)]);
const search = route(["s"], {
  page: optional(integer),
  tag: optional(list(text)),
  q: text,
  at: optional(list(integer)),
});
const postcode = conversion<string>({
  read: () => ({ success: false, error: "a postcode" }),
  write: value => value,
});

const read = (url: unknown) => callWith(safeParse, user, url);
const find = (query: string) => () => safeParseLenient(search, "/s" + query);
const inPath = "The path of the URL cannot be read. ";

const readings: ReadonlyArray<Refusal> = [
  refusal(read(7), { code: "NotText" }, "The URL is not a text."),
  refusal(
    read("/x/7"),
    { code: "NoMatch", problem: "otherName", position: 0 },
    "The URL differs from the route at name 1.",
  ),
  refusal(
    () => safeParse(append(user, route(["edit"])), "/u/7/view"),
    { code: "NoMatch", problem: "otherName", position: 2 },
    "The URL differs from the route at name 3.",
  ),
  refusal(
    read("/u"),
    { code: "NoMatch", problem: "tooShort", position: 1 },
    "The URL ends before name 2 of the route.",
  ),
  refusal(
    read("/u/7/x"),
    { code: "NoMatch", problem: "tooLong", position: 2 },
    "The route ends before name 3 of the URL.",
  ),
  refusal(
    read("/u/7/"),
    { code: "NoMatch", problem: "trailingSlash" },
    "Only one of the URL and the route has a slash at the end.",
  ),
  refusal(
    read("u/7"),
    { code: "InvalidPath", reason: { code: "WrongAnchor", expected: "abs" } },
    inPath + "It does not start with a slash.",
  ),
  refusal(
    read("//u/7"),
    { code: "InvalidPath", reason: { code: "InvalidRoot" } },
    inPath + "It does not start with exactly one slash.",
  ),
  refusal(
    read("/u/%zz"),
    { code: "InvalidPath", reason: { code: "InvalidEncoding", position: 1 } },
    inPath
      + "Name 2 has a broken escape or a character that has "
      + "to be escaped.",
  ),
  refusal(
    read("/u/.."),
    {
      code: "InvalidPath",
      reason: {
        code: "InvalidName",
        position: 1,
        reason: { code: "DotSegment", text: ".." },
      },
    },
    inPath
      + 'Name 2 is refused. It is "..", which stands for a '
      + "place and not for a name.",
  ),
  refusal(
    read("/u/x"),
    { code: "InvalidPathValue", name: "id", expected: "a whole number" },
    'The path parameter "id" is wrong. Expected a whole number.',
  ),
  refusal(
    read("/u/7#x"),
    { code: "Fragment", index: 4 },
    'The URL has a "#", and a route has no fragment. It is at index 4.',
  ),
  refusal(
    read("/u/7\n"),
    { code: "ControlCharacter", index: 4 },
    "The URL has a control character, such as a new line. It is at index 4.",
  ),
  refusal(
    find("?q=%ff"),
    { code: "InvalidEncoding", index: 5 },
    "The query has a broken escape or half of a surrogate pair. "
      + "It is at index 5.",
  ),
  refusal(
    () => safeParse(user, "/u/7?a=1"),
    { code: "UnknownParameter" },
    "The URL has a query parameter that the route does not declare.",
  ),
  refusal(
    () => safeParse(user, "/u/%37"),
    { code: "OtherSpelling" },
    "The URL is not spelled as Hodos writes it.",
  ),
  refusal(
    find("?page=x&page=1&tag=a&tag=&at=1&at=b"),
    {
      code: "InvalidQuery",
      failures: [
        { code: "RepeatedParameter", name: "page" },
        { code: "EmptyItem", name: "tag", position: 1 },
        { code: "MissingParameter", name: "q" },
        {
          code: "InvalidValue",
          name: "at",
          position: 1,
          expected: "a whole number",
        },
      ],
    },
    'The query parameter "page" occurs more than once. '
      + 'Item 2 of the query parameter "tag" is empty. '
      + 'The query parameter "q" is missing. '
      + 'Item 2 of the query parameter "at" is wrong. '
      + "Expected a whole number.",
  ),
  refusal(
    find("?q=&page=x"),
    {
      code: "InvalidQuery",
      failures: [
        { code: "InvalidValue", name: "page", expected: "a whole number" },
      ],
    },
    'The query parameter "page" is wrong. Expected a whole number.',
  ),
  refusal(
    () => safeParseLenient(route(["p"], { code: postcode }), "/p?code=1"),
    {
      code: "InvalidQuery",
      failures: [
        { code: "InvalidValue", name: "code", expected: "a postcode" },
      ],
    },
    'The query parameter "code" is wrong. Expected a postcode.',
  ),
];

const write = (values: unknown) => callWith(safeRender, search, values);

const writings: ReadonlyArray<Refusal> = [
  refusal(
    write([]),
    { code: "InvalidValues", part: "values" },
    'The values are not a plain object with only "path" and "query" in it.',
  ),
  refusal(
    write({ path: 7 }),
    { code: "InvalidValues", part: "path" },
    "The values of the path are not a plain object.",
  ),
  refusal(
    write({ query: 7 }),
    { code: "InvalidValues", part: "query" },
    "The values of the query are not a plain object.",
  ),
  refusal(
    write({ path: { id: 7 } }),
    { code: "UndeclaredValue", part: "path", position: 0 },
    "Value 1 of the path has a name that the route does not " + "declare.",
  ),
  refusal(
    write({ query: { q: "a", pgae: 7 } }),
    { code: "UndeclaredValue", part: "query", position: 1 },
    "Value 2 of the query has a name that the route does not " + "declare.",
  ),
  refusal(
    callWith(safeRender, route(["s"], { 'a\n\u202e"b': text }), {}),
    {
      code: "InvalidQuery",
      failures: [{ code: "MissingValue", name: 'a\n\u202e"b' }],
    },
    "The query parameter " + String.raw`"a\u{a}\u{202e}\u{22}b" has no value.`,
  ),
  refusal(
    callWith(safeRender, user, {}),
    { code: "InvalidPathValue", name: "id", expected: "a value" },
    'The path parameter "id" is wrong. Expected a value.',
  ),
  refusal(
    () => safeRender(named, { path: { name: "a/b" } }),
    {
      code: "InvalidPathValue",
      name: "name",
      reason: { code: "ForbiddenCharacter", index: 1 },
    },
    'The value of the path parameter "name" cannot be a name in a URL. '
      + "It has a character that is not allowed at index 1.",
  ),
  refusal(
    write({ query: { page: 1.5, tag: ["a", ""], at: ["b"] } }),
    {
      code: "InvalidQuery",
      failures: [
        { code: "UnwritableValue", name: "page", expected: "a whole number" },
        { code: "EmptyItem", name: "tag", position: 1 },
        { code: "MissingValue", name: "q" },
        {
          code: "UnwritableValue",
          name: "at",
          position: 0,
          expected: "a whole number",
        },
      ],
    },
    'The query parameter "page" is wrong. Expected a whole number. '
      + 'Item 2 of the query parameter "tag" is empty. '
      + 'The query parameter "q" has no value. '
      + 'Item 1 of the query parameter "at" is wrong. '
      + "Expected a whole number.",
  ),
];

/** At least one refusal for each code of a URL and of the values. */
export const refusals = [...readings, ...writings];
