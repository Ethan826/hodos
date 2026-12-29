$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class CodePages {
  // The characters that a rule for upload names depends on.
  const string Asked = "/\\.:~-%0123456789abcdefuABCDEFU";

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
      lines.Add("page " + page);
      for (int unit = 0x80; unit < 0x10000; unit++) {
        if (unit >= 0xD800 && unit < 0xE000) continue;
        string text = Convert(page, (char) unit);
        foreach (char result in text)
          if (Asked.IndexOf(result) >= 0)
            lines.Add(page + " " + unit + " " + (int) result);
      }
    }
    return lines;
  }
}
'@
[CodePages]::Observe()
