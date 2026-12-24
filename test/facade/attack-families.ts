/** A family's published weakness and a page that describes the attack. */
interface Family {
  readonly weakness: string;
  readonly source: string;
}

/** The page of one weakness in the Common Weakness Enumeration. */
const cwe = (number: number) =>
  `https://cwe.mitre.org/data/definitions/${String(number)}.html`;

/** A security record of one product. */
const cve = (id: string) => `https://cveawg.mitre.org/api/cve/${id}`;

const orange =
  "https://i.blackhat.com/us-18/Wed-August-8/"
  + "us-18-Orange-Tsai-Breaking-Parser-Logic-Take-Your-Path-"
  + "Normalization-Off-And-Pop-0days-Out-2.pdf";
const microsoft = "https://learn.microsoft.com/en-us/windows/win32/";
const nodeTar = "https://github.com/advisories/";
const devcore =
  "https://devco.re/blog/2025/01/09/"
  + "worstfit-unveiling-hidden-transformers-in-windows-ansi/";
const naming = microsoft + "fileio/naming-a-file";
const gitNotes =
  "https://raw.githubusercontent.com/git/git/master/"
  + "Documentation/RelNotes/2.14.6.adoc";

/** The families of path attacks, and where each one is described. */
export const families = {
  "climbing out": { weakness: "CWE-22", source: cwe(22) },
  "climbing that survives a filter": { weakness: "CWE-34", source: cwe(34) },
  "archive entries": {
    weakness: "CWE-22, CWE-36",
    source: "https://security.snyk.io/research/zip-slip-vulnerability",
  },
  "drive-relative entries": {
    weakness: "CWE-39",
    source: nodeTar + "GHSA-5955-9wpr-37jh",
  },
  "encoded climbing": {
    weakness: "CWE-22, CWE-176",
    source: "https://owasp.org/www-community/attacks/Path_Traversal",
  },
  "double encoding": {
    weakness: "CWE-174",
    source: "https://owasp.org/www-community/Double_Encoding",
  },
  "another way to write a path": { weakness: "CWE-41", source: cwe(41) },
  "an ending that Windows removes": {
    weakness: "CWE-46, CWE-162",
    source: naming,
  },
  "a sibling with the same beginning": {
    weakness: "CWE-187",
    source: nodeTar + "GHSA-c28r-hw5m-5gv3",
  },
  "a location without its slash": { weakness: "CWE-22", source: orange },
  "path parameters": { weakness: "CWE-22", source: orange },
  NUL: { weakness: "CWE-158", source: cwe(158) },
  "half a character": { weakness: "CWE-176", source: cwe(176) },
  "another site": { weakness: "CWE-601", source: cwe(601) },
  "a scheme in a relative URL": {
    weakness: "CWE-601, CWE-79",
    source: "https://www.rfc-editor.org/rfc/rfc3986.txt",
  },
  "a query or fragment in a name": { weakness: "CWE-173", source: cwe(173) },
  "Windows device roots": {
    weakness: "CWE-66",
    source:
      "https://projectzero.google/2016/02/"
      + "the-definitive-guide-on-win32-to-nt.html",
  },
  "a share that leaks a login": {
    weakness: "CWE-40",
    source: "https://attack.mitre.org/techniques/T1187",
  },
  "message channels as shares": {
    weakness: "CWE-66",
    source:
      "https://learn.microsoft.com/en-us/troubleshoot/windows-server/"
      + "networking/inter-process-communication-share-null-session",
  },
  "administrative shares": {
    weakness: "CWE-40",
    source:
      "https://learn.microsoft.com/en-us/troubleshoot/windows-server/"
      + "networking/remove-administrative-shares",
  },
  devices: { weakness: "CWE-67", source: cwe(67) },
  "special files": {
    weakness: "CWE-66",
    source: "https://man7.org/linux/man-pages/man5/proc_pid_root.5.html",
  },
  streams: { weakness: "CWE-69", source: cwe(69) },
  "macOS forks": {
    weakness: "CWE-66",
    source: "https://seclists.org/bugtraq/2005/Feb/309",
  },
  "NTFS internal names": {
    weakness: "CWE-66",
    source:
      "https://www.bleepingcomputer.com/news/security/windows-10-"
      + "bug-corrupts-your-hard-drive-on-seeing-this-files-icon/",
  },
  "short names": { weakness: "CWE-41", source: naming },
  "letter case and Unicode form": {
    weakness: "CWE-178",
    source: nodeTar + "GHSA-qq89-hq3f-393p",
  },
  "a name moved to another system": { weakness: "CWE-41", source: gitNotes },
  "look-alikes": { weakness: "CWE-176, CWE-180", source: devcore },
  "letters that look the same": { weakness: "CWE-1007", source: cwe(1007) },
  "text that runs backwards": {
    weakness: "CWE-451",
    source: "https://trojansource.codes/",
  },
  "invisible characters": {
    weakness: "CWE-451",
    source: "https://www.unicode.org/reports/tr39/",
  },
  "log and terminal control": {
    weakness: "CWE-117, CWE-150",
    source: cve("CVE-2025-55754"),
  },
  "header splitting": { weakness: "CWE-93, CWE-113", source: cwe(113) },
  "a final line break": { weakness: "CWE-162", source: cve("CVE-2025-48384") },
  "read as an option": {
    weakness: "CWE-88",
    source: "https://www.exploit-db.com/papers/33930",
  },
  "shell expansion": { weakness: "CWE-78", source: cwe(78) },
  wildcards: { weakness: "CWE-155", source: cwe(155) },
  markup: { weakness: "CWE-79", source: cwe(79) },
  "names with a meaning elsewhere": {
    weakness: "CWE-22, CWE-1321",
    source: cve("CVE-2014-9390"),
  },
  length: {
    weakness: "no weakness number",
    source: microsoft + "fileio/filesystem-functionality-comparison",
  },
  "extension text": {
    weakness: "no weakness number",
    source: "docs/plans/2026-12-24-a05-native-paths-design.md",
  },
} satisfies Record<string, Family>;

/** The name of one family in the table. */
export type FamilyName = keyof typeof families;
