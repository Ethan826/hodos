param([Parameter(Mandatory)][string] $Root)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# mkdtempSync appends six random characters to the prefix C:\hodos-.
if ($Root -cnotmatch '\AC:\\hodos-[A-Za-z0-9]{6}\z') {
    throw "Refusing to remove an unexpected test directory: $Root"
}

# The test's after hook invokes this separate process even on failure and
# checks that the root is gone. The \\?\ prefix preserves trailing dots and
# spaces during removal.
[IO.Directory]::Delete('\\?\' + $Root, $true)
