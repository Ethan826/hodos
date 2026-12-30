import { layerNames } from "./layer-policy.ts";

/** A line, a rule, a message and a severity, as ESLint reports them. */
export type Diagnostic = readonly [number, string | null, string, number];

/** Code that breaks a rule in some places, with its corrected twin. */
export interface Row {
  readonly name: string;
  readonly places: ReadonlyArray<string>;
  readonly bad: string;
  readonly good: string;
}

export const core = ["src/domain", "src/features"];
export const outer = ["src/format", "src/runtime", "src/program", "src/facade"];
export const domain = ["src/domain"];
export const all = layerNames.map(layer => "src/" + layer);
export const both = ["src/domain", "test"];
export const sourcePair = ["src/domain", "src/runtime"];
export const switches = ["src/domain", "src/runtime", "test"];
export const tagged =
  'type T = { readonly _tag: "A" } | { readonly _tag: "B" }\n';
export const tagGood =
  tagged
  + ("export const f = (t: T) => {\n  switch (t._tag) {\n    case "
    + '"A": return true\n    case "B": return false\n  }\n}');
export const guardedTag =
  "type T = { readonly success: string } | "
  + "{ readonly failure: string }\n"
  + 'export const f = (t: T) => "success" in t';
const testPlace = (layer: string) => "test/" + layer;
export const outsideCore = [...outer, ...layerNames.map(testPlace)];
export const facadePlaces = ["src/facade", "test/facade"];
export const common = 'export const value = "ok"';

/** Memory that can change or be shared, which the core may not use. */
const mutableMemory = [
  "WeakRef",
  "FinalizationRegistry",
  "SharedArrayBuffer",
  "Atomics",
  "ArrayBuffer",
  "DataView",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float16Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
];

/** Every global that Domain and Features refuse. */
export const restrictedGlobals = [
  "globalThis",
  "eval",
  "Function",
  "Date",
  "Set",
  "Map",
  "WeakSet",
  "WeakMap",
  "Math",
  "Reflect",
  "Intl",
  ...mutableMemory,
];
export const localeMembers = [
  "localeCompare",
  "toLocaleUpperCase",
  "toLocaleLowerCase",
  "toLocaleString",
];
export const localeArgs = (name: string) =>
  name === "localeCompare" ? '"a"' : "";
export const localeDestructure = (name: string) =>
  `interface Receiver { readonly ${name}: () => string }\nexport `
  + `const f = ({ ${name} }: Receiver) => ${name}()`;
