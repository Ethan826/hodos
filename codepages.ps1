$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class Pages {
  [DllImport("kernel32", CharSet=CharSet.Unicode, ExactSpelling=true, SetLastError=true)] static extern int WideCharToMultiByte(uint cp, uint flags, char[] w, int n, byte[] b, int m, IntPtr d, IntPtr u);
  [DllImport("kernel32", CharSet=CharSet.Unicode, ExactSpelling=true, SetLastError=true)] static extern int MultiByteToWideChar(uint cp, uint flags, byte[] b, int n, char[] w, int m);
  [DllImport("kernel32")] static extern bool IsValidCodePage(uint cp);
  public static List<string> Run() {
    foreach (var t in new[] { new { P = 932u, C = '\u30A2', B = new byte[] { 0x83, 0x41 } }, new { P = 1253u, C = '\u03B1', B = new byte[] { 0xE1 } }, new { P = 1251u, C = '\u0416', B = new byte[] { 0xC6 } } }) {
      var x = new byte[8]; var y = new char[8]; int q = WideCharToMultiByte(t.P, 0, new[] { t.C }, 1, x, 8, IntPtr.Zero, IntPtr.Zero);
      if (q != t.B.Length || x[0] != t.B[0] || (q == 2 && x[1] != t.B[1])) throw new Exception("self-check: wrong bytes on page " + t.P);
      if (MultiByteToWideChar(t.P, 0, x, q, y, 8) != 1 || y[0] != t.C) throw new Exception("self-check: wrong way back on page " + t.P);
    }
    var o = new List<string>(); int pages = 0; long calls = 0; var names = new StringBuilder();
    for (uint cp = 1; cp < 65536; cp++) {
      if (!IsValidCodePage(cp) || cp == 65000 || cp == 65001 || cp == 54936) continue;
      pages++; names.Append(cp).Append(' ');
      var b = new byte[64]; var w = new char[64]; var c = new char[1];
      for (int u = 0x80; u < 0x10000; u++) {
        if (u >= 0xD800 && u < 0xE000) continue;
        c[0] = (char)u; calls++;
        int n = WideCharToMultiByte(cp, 0, c, 1, b, 64, IntPtr.Zero, IntPtr.Zero); if (n <= 0) continue;
        int k = MultiByteToWideChar(cp, 0, b, n, w, 64); if (k <= 0) continue;
        for (int i = 0; i < k; i++) if (w[i] == '/' || w[i] == '\\' || w[i] == '.' || w[i] == ':') { o.Add("HIT " + cp + " " + u.ToString("X4") + " " + ((int)w[i]).ToString("X2") + " " + k); break; }
        if (n == 1 && b[0] == 0x5C && w[0] != '\\') o.Add("BYTE5C " + cp + " " + u.ToString("X4"));
        if (n == 1 && b[0] == 0x2F && w[0] != '/') o.Add("BYTE2F " + cp + " " + u.ToString("X4"));
      }
    }
    o.Add("PAGES " + pages + " CALLS " + calls + " LIST " + names); return o;
  }
}
'@
[Pages]::Run() | ForEach-Object { $_ }
"ACP " + [Text.Encoding]::Default.CodePage
[Environment]::OSVersion.VersionString
