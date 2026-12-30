"""Records which names CPython calls reserved on Windows.

Run it with CPython 3.13 or later, which has `ntpath.isreserved`:

    python3.13 tools/gates/record-reserved-names.py \
        > tools/gates/reserved-names.json

`oracles.test.ts` compares `win32.segment` with the list and holds its digest.
The answers come from `ntpath._isreservedname`, which takes one name. The
public `ntpath.isreserved` takes a path, and first removes a drive such as
`C:` and splits the rest at each separator. For a name without `/`, `\\` and
`:` both have to agree, and this script checks that they do.

https://docs.python.org/3/library/os.path.html#os.path.isreserved
"""

import itertools
import json
import ntpath
import platform

DIGITS = [*"0123456789", "\u00b9", "\u00b2", "\u00b3", "\u2070", "\u2074", "10"]
BASES = [
    *["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"],
    *["COM" + digit for digit in DIGITS],
    *["LPT" + digit for digit in DIGITS],
    *["COM", "LPT", "NULL", "CONIN", "CONOUT", "CLOCK$", "CON$", "CO", "a"],
]
SPELLINGS = {
    "upper": str.upper,
    "lower": str.lower,
    "capital": str.capitalize,
}
# `{}` stands for the base.
AROUND = [
    *["{}", "{} ", "{}  ", "{}.", "{}..", "{}. ", "{} .", "{}.txt"],
    *["{} .txt", "{}  .txt", "{}. .txt", "{}..txt", "{}.tar.gz", "{}.txt "],
    *["{}.txt.", "{}:", "{}:x", "{}0", "{}x", "{} x", "{}$", "{}-", "{},"],
    *["{}\t", "{}\u00a0", "{}\u00a0.txt", "{}\u3000", " {}", ".{}", "x{}"],
    *["x.{}", "{}\u0301", "{}\ufe0f", "{}/x", "x\\{}"],
]
# `{}` stands for each character from U+0000 to U+FFFF but the surrogates.
FRAMES = [
    *["{}", "a{}", "a{}b", "{}a", "NUL{}", "NUL{}.txt", "NUL.{}", "{}NUL"],
    *["N{}L", "COM{}", "LPT{}", "COM{}.txt", "C{}M1", "L{}T1", "CO{}"],
    *["{}ON", "P{}N", "A{}X", "CON{}N$", "CONIN{}", "CONOUT{}", "C{}NOUT$"],
]
CHARACTERS = [
    chr(point) for point in range(0x10000) if not 0xD800 <= point < 0xE000
]


def is_reserved(name):
    answer = ntpath._isreservedname(name)
    if not any(character in name for character in "/\\:"):
        assert ntpath.isreserved(name) == answer, repr(name)
    return answer


def flags(base):
    names = [around.replace("{}", base) for around in AROUND]
    return "".join("1" if is_reserved(name) else "0" for name in names)


def ranges(frame):
    """The reserved characters in hexadecimal, such as `0-1f 22`.

    The surrogates between U+D7FF and U+E000 do not end a range.
    """
    found = [
        is_reserved(frame.replace("{}", character)) for character in CHARACTERS
    ]
    runs = []
    for reserved, members in itertools.groupby(
        zip(found, CHARACTERS), key=lambda pair: pair[0]
    ):
        if reserved:
            run = [character for _, character in members]
            ends = sorted({ord(run[0]), ord(run[-1])})
            runs.append("-".join(f"{end:x}" for end in ends))
    return " ".join(runs)


print(
    json.dumps(
        {
            "source": "ntpath._isreservedname",
            "python": platform.python_version(),
            "around": AROUND,
            "names": {
                spelling(base): flags(spelling(base))
                for base in BASES
                for spelling in SPELLINGS.values()
            },
            "frames": {frame: ranges(frame) for frame in FRAMES},
        },
        indent=2,
        ensure_ascii=True,
    )
)
