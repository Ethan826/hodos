$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class CodePages {
  // Without CharSet.Unicode, .NET would convert each character first.
  [DllImport("kernel32", CharSet=CharSet.Unicode, ExactSpelling=true)]
  static extern int WideCharToMultiByte(uint page, uint flags, char[] text,
    int length, byte[] bytes, int size, IntPtr fallback, IntPtr used);

  [DllImport("kernel32", CharSet=CharSet.Unicode, ExactSpelling=true)]
  static extern int MultiByteToWideChar(uint page, uint flags, byte[] bytes,
    int length, char[] text, int size);

  [DllImport("kernel32")]
  static extern bool IsValidCodePage(uint page);

  // The text that a character becomes on a page, or an empty text.
  static string Convert(uint page, char character) {
    var bytes = new byte[64];
    var text = new char[64];
    int count = WideCharToMultiByte(page, 0, new[] { character }, 1, bytes,
      64, IntPtr.Zero, IntPtr.Zero);
    if (count <= 0) return "";
    int length = MultiByteToWideChar(page, 0, bytes, count, text, 64);
    return length <= 0 ? "" : new string(text, 0, length);
  }

  // UTF-7, UTF-8 and GB18030 can write every character, so nothing changes.
  static bool HasEveryCharacter(uint page) {
    return page == 65000 || page == 65001 || page == 54936;
  }

  public static List<string> Observe() {
    var lines = new List<string>();
    if (Convert(1253, '\u03B1') != "\u03B1" || Convert(932, '\u30A2') != "\u30A2")
      throw new Exception("Windows did not receive the characters unchanged");
    for (uint page = 1; page < 65536; page++) {
      if (!IsValidCodePage(page) || HasEveryCharacter(page)) continue;
      // What the page writes when it has nothing similar, mostly a question mark.
      string fallback = Convert(page, '\uE123');
      lines.Add("page " + page + " " + (fallback.Length == 1 ? (int) fallback[0] : -1));
      for (int unit = 0x80; unit < 0x10000; unit++) {
        if (unit >= 0xD800 && unit < 0xE000) continue;
        string text = Convert(page, (char) unit);
        if (text == fallback) continue;
        foreach (char result in text)
          if (result > ' ' && result <= '~')
            lines.Add(page + " " + unit + " " + (int) result);
      }
    }
    return lines;
  }
}
'@
# One line for each replacement: the character, its result, and the pages.
$lines = [CodePages]::Observe()
"pages " + @($lines | Where-Object { $_.StartsWith('page ') }).Count
$lines | Where-Object { $_.StartsWith('page ') } | Group-Object { $_.Split(' ')[2] } |
  ForEach-Object { 'fallback ' + $_.Name + ' on ' + $_.Count + ' pages' }
$lines | Where-Object { -not $_.StartsWith('page ') } | ForEach-Object {
  $parts = $_.Split(' ')
  [pscustomobject]@{ Key = $parts[1] + ' ' + $parts[2]; Page = $parts[0] }
} | Group-Object Key | ForEach-Object {
  'hit ' + $_.Name + ' ' + (($_.Group.Page | Select-Object -Unique) -join ',')
}
