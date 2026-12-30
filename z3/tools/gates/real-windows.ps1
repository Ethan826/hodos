param(
    [Parameter(Mandatory)][string] $InputFile,
    [Parameter(Mandatory)][string] $OutputFile,
    [Parameter(Mandatory)][string] $Root,
    [Parameter(Mandatory)][string] $NodeExecutable,
    [Parameter(Mandatory)][string] $ListingScript,
    [Parameter(Mandatory)][string] $ListingOutput
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function From-Units($Units) {
    return -join [char[]] $Units
}

function To-Units([string] $Text) {
    foreach ($Character in $Text.ToCharArray()) {
        [int] $Character
    }
}

function Observe-Name($Request) {
    if (@([IO.Directory]::GetFileSystemEntries($Request.directory)).Count -ne 0) {
        throw "Case $($Request.id) directory was not empty"
    }
    $Name = From-Units $Request.name
    $Path = $Request.directory + '\' + $Name
    $Outcome = 'created'
    try {
        if ($Request.kind -ceq 'file') {
            [IO.File]::WriteAllText($Path, $Request.id)
        } elseif ($Request.kind -ceq 'directory') {
            [void] [IO.Directory]::CreateDirectory($Path)
        } else {
            throw "Unknown kind $($Request.kind)"
        }
    } catch [System.Management.Automation.MethodInvocationException] {
        $Outcome = $_.Exception.InnerException.GetType().Name
    }
    $Entries = @([IO.DirectoryInfo]::new($Request.directory).GetFileSystemInfos())
    $Listing = @(
        foreach ($Entry in $Entries) {
            $Kind = if ($Entry -is [IO.DirectoryInfo]) { 'directory' } else { 'file' }
            @{ name = @(To-Units $Entry.Name); kind = $Kind }
        }
    )
    $Content = $null
    if ($Outcome -ceq 'created' -and $Entries.Count -eq 1 -and
        $Entries[0] -is [IO.FileInfo] -and
        [string]::Equals($Entries[0].Name, $Name, [StringComparison]::Ordinal)) {
        $Content = [IO.File]::ReadAllText($Path)
    }
    return @{
        id = $Request.id
        received = @(To-Units $Name)
        outcome = $Outcome
        listing = $Listing
        content = $Content
    }
}

function Observe-Read($Request) {
    $Path = From-Units $Request.name
    return @{
        id = $Request.id
        received = @(To-Units $Path)
        fullPath = @(To-Units ([IO.Path]::GetFullPath($Path)))
        content = [IO.File]::ReadAllText($Path)
    }
}

function Observe-Locations {
    $Original = [Environment]::CurrentDirectory
    try {
        [Environment]::CurrentDirectory = $Root + '\first'
        $First = @(To-Units ([IO.Path]::GetFullPath('C:docs')))
        [Environment]::CurrentDirectory = $Root + '\second'
        $Second = @(To-Units ([IO.Path]::GetFullPath('C:docs')))
        $OnC = @(To-Units ([IO.Path]::GetFullPath('\docs')))
        [Environment]::CurrentDirectory = 'D:\'
        $OnD = @(To-Units ([IO.Path]::GetFullPath('\docs')))
        return ,@($First, $Second, $OnC, $OnD)
    } finally {
        [Environment]::CurrentDirectory = $Original
    }
}

$Request = Get-Content -LiteralPath $InputFile -Raw | ConvertFrom-Json
Write-Output "Windows $([Environment]::OSVersion.Version) PowerShell $($PSVersionTable.PSVersion)"
$Answers = @(
    foreach ($Name in $Request.names) {
        Observe-Name $Name
    }
)
$Reads = @(
    foreach ($Read in $Request.reads) {
        Observe-Read $Read
    }
)
$Locations = Observe-Locations
& $NodeExecutable $ListingScript $InputFile $ListingOutput
if ($LASTEXITCODE -ne 0) {
    throw "Node listing process failed with exit code $LASTEXITCODE"
}
@{ names = $Answers; reads = $Reads; locations = $Locations } |
    ConvertTo-Json -Depth 10 -Compress |
    Set-Content -LiteralPath $OutputFile -Encoding utf8NoBOM
