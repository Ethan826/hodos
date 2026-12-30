# Security

Hodos (`hodos-path` on npm) is a TypeScript library that reads and builds file
paths and URL paths.

## Report a vulnerability privately

Please use [GitHub's private form](https://github.com/Ethan826/hodos/security/advisories/new)
to report a vulnerability in Hodos. You need a GitHub account. Do not open an
issue for it, because everyone can read issues. Only you and we can read the
report. If it leads to a fix, we publish an advisory, a public notice on GitHub,
when the fix is out.

Please include:

- the version of `hodos-path`, which `npm ls hodos-path` shows, and of Node or Bun
- the call, with the exact text that you passed
- what Hodos answered, and what you expected
- what an attacker could do, for example write a file outside the folder for
  uploads.

If the text has characters that are invisible or look like others, write them as
escapes, such as `"\u00a0"` for a no-break space, so that we can tell which they
are.

## What counts as a vulnerability

Each of these would be a vulnerability in Hodos:

- `uploadSegment`, which checks the name of an uploaded file, accepts a name that
  leads out of the upload folder.
- `parse`, which reads a path from text, accepts a path that goes up a folder,
  such as `/photos/../secret.txt`.
- A short text makes Hodos run for seconds, so an attacker could slow down your
  server.
- An error from Hodos contains a private filename that you passed.

A danger that Hodos cannot see in the text is not a vulnerability in Hodos. For
example, Hodos never reads the disk, so your program has to check for a symbolic
link that leads out of the folder. The README lists these dangers under [What
Hodos does not protect
against](https://github.com/Ethan826/hodos#what-hodos-does-not-protect-against).

If you are not sure whether you found a vulnerability, please report it privately.
For any other bug, [open an issue](https://github.com/Ethan826/hodos/issues).

## Update to the newest version to get fixes

We fix vulnerabilities only in the newest 1.x version. If you use an older one,
read the [changelog](https://github.com/Ethan826/hodos/blob/main/CHANGELOG.md) and
then update. A fix can make Hodos refuse a name that it accepted before.

```sh
npm install hodos-path@latest
```

## We announce fixed vulnerabilities in the changelog and on GitHub

The changelog lists each vulnerability that we fix under "Security". If a
published version had it, we also publish an
[advisory](https://github.com/Ethan826/hodos/security/advisories) that says which
versions are affected. `npm audit` can then warn you if your project uses one of
them.

If you reported the vulnerability, we will agree on the publication date with you.
We will name you in the advisory if you wish.
