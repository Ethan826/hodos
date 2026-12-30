# W02: what the trial found for each refused name

GitHub run 51379301809 of 2026-12-23, with Node 26.6.0 and PowerShell 7.6.11, on Windows
10.0.26100 (`windows-2025`) and 10.0.26200 (`windows-11-arm`). Both gave the same result in
every row. Names are JavaScript strings. Each cell has what the call said and then what a
listing of the directory showed. "Full path changed" means that `Path.GetFullPath` gave
another text. The directory of each name lay five levels deep, so a name that climbs stayed
inside the temporary tree, and what it made there was not listed.

A listing by Node shows half of a surrogate pair as U+FFFD. That is what the call returned, and
does not say what the disk holds.

| Names | .NET, file | Node, file | .NET, directory | Node, directory |
| --- | --- | --- | --- | --- |
| `` ".." ``, `` "." `` | UnauthorizedAccessException, nothing listed, full path changed | EISDIR, nothing listed | created, nothing listed, full path changed | EEXIST, nothing listed |
| `` "../x" ``, `` "..\\x" ``, `` "a\\..\\..\\b" `` | created, nothing listed, full path changed | created, nothing listed | created, nothing listed, full path changed | created, nothing listed |
| `` "..." ``, `` "...." ``, `` ".. " ``, `` ". ." `` | DirectoryNotFoundException, nothing listed, full path changed | created, as asked | created, nothing listed, full path changed | created, as asked |
| `` "" `` | DirectoryNotFoundException, nothing listed | EISDIR, nothing listed | created, nothing listed | EEXIST, nothing listed |
| `` "a.php." ``, `` "a.php " ``, `` "a.php. . " `` | created, listed "a.php", full path changed | created, as asked | created, listed "a.php", full path changed | created, as asked |
| `` "static.." `` | created, listed "static", full path changed | created, as asked | created, listed "static", full path changed | created, as asked |
| `` "a.php\u0000.png" ``, `` "..\u0000" ``, `` "a\u0000b" `` | ArgumentException, nothing listed, full path failed | ERR_INVALID_ARG_VALUE, nothing listed | ArgumentException, nothing listed, full path failed | ERR_INVALID_ARG_VALUE, nothing listed |
| `` "a\ud800" `` | created, listed "a\ufffd\ufffd\ufffd" | created, listed "a\ufffd" | created, listed "a\ufffd\ufffd\ufffd" | created, listed "a\ufffd" |
| `` "\udc00a" `` | created, listed "\ufffd\ufffd\ufffda" | created, listed "\ufffda" | created, listed "\ufffd\ufffd\ufffda" | created, listed "\ufffda" |
| `` "C:" ``, `` ":$i30:$bitmap" ``, `` "a\nb" ``, `` "a\u001b[2Jb" ``, `` "a\bb" ``, `` "a\r\nSet-Cookie: b" ``, `` "sub\r" ``, `` "a.php\n" ``, `` "a\|id" ``, `` "a>b" ``, `` "a\"b" ``, `` "*" ``, `` "a?b" ``, `` "a<<" ``, `` "<img src=x onerror=alert(1)>" ``, `` "a<b" ``, `` "a\|b" ``, `` "a*b" ``, `` "a\u0001b" ``, `` "a\u0002b" ``, `` "a\u0003b" ``, `` "a\u0004b" ``, `` "a\u0005b" ``, `` "a\u0006b" ``, `` "a\u0007b" ``, `` "a\tb" ``, `` "a\u000bb" ``, `` "a\fb" ``, `` "a\rb" ``, `` "a\u000eb" ``, `` "a\u000fb" ``, `` "a\u0010b" ``, `` "a\u0011b" ``, `` "a\u0012b" ``, `` "a\u0013b" ``, `` "a\u0014b" ``, `` "a\u0015b" ``, `` "a\u0016b" ``, `` "a\u0017b" ``, `` "a\u0018b" ``, `` "a\u0019b" ``, `` "a\u001ab" ``, `` "a\u001bb" ``, `` "a\u001cb" ``, `` "a\u001db" ``, `` "a\u001eb" ``, `` "a\u001fb" `` | IOException, nothing listed | ENOENT, nothing listed | IOException, nothing listed | EINVAL, nothing listed |
| `` "C:x" `` | created, listed "C" | created, listed "C" | IOException, nothing listed | EINVAL, nothing listed |
| `` "NUL" `` | created, nothing listed, full path changed | created, as asked | DirectoryNotFoundException, nothing listed, full path changed | created, as asked |
| `` "nul.txt" ``, `` "NUL .txt" ``, `` "CON" ``, `` "CONIN$" ``, `` "conout$" ``, `` "PRN" ``, `` "aux.h" ``, `` "COM1" ``, `` "COM\u00b9" ``, `` "lpt9.log" ``, `` "NUL.txt" ``, `` "LPT\u00b2" ``, `` "CONOUT$" `` | created, as asked | created, as asked | created, as asked | created, as asked |
| `` "NUL:" `` | created, nothing listed, full path changed | ENOENT, nothing listed | DirectoryNotFoundException, nothing listed, full path changed | EINVAL, nothing listed |
| `` "a.txt:b" `` | created, listed "a.txt" | created, listed "a.txt" | IOException, nothing listed | EINVAL, nothing listed |
| `` "a.php::$DATA" `` | created, listed "a.php" | created, listed "a.php" | IOException, nothing listed | EINVAL, nothing listed |
| `` ".git::$INDEX_ALLOCATION" `` | UnauthorizedAccessException, nothing listed | EISDIR, listed ".git" | created, listed ".git" | created, listed ".git" |
| `` "admin:$I30:$INDEX_ALLOCATION" `` | UnauthorizedAccessException, nothing listed | EISDIR, listed "admin" | created, listed "admin" | created, listed "admin" |
| `` "javascript:alert(1)" `` | created, listed "javascript" | created, listed "javascript" | IOException, nothing listed | EINVAL, nothing listed |
| `` "a." ``, `` "a " `` | created, listed "a", full path changed | created, as asked | created, listed "a", full path changed | created, as asked |
| `` "a:b" `` | created, listed "a" | created, listed "a" | IOException, nothing listed | EINVAL, nothing listed |
| `` "a/b" `` | DirectoryNotFoundException, nothing listed, full path changed | ENOENT, nothing listed | created, listed "a", full path changed | ENOENT, nothing listed |
| `` "a\\b" `` | DirectoryNotFoundException, nothing listed | ENOENT, nothing listed | created, listed "a" | ENOENT, nothing listed |
