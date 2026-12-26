import type { InvalidUploadSegment } from "../../src/facade/index.ts";

/** A real kind of name, and its refusal, or undefined when it passes. */
type OrdinaryName = readonly [
  label: string,
  text: string,
  fault: InvalidUploadSegment | undefined,
];

const leading: InvalidUploadSegment = { code: "LeadingCharacter" };
const spaceAt = (index: number): InvalidUploadSegment => ({
  code: "WhiteSpace",
  index,
});
const invisibleAt = (index: number): InvalidUploadSegment => ({
  code: "InvisibleCharacter",
  index,
});

/** What cameras, screenshot tools, browsers and phones call a file. */
const toolNames: ReadonlyArray<OrdinaryName> = [
  [
    "some macOS versions, U+202F before PM",
    "Screenshot 2026-01-02 at 3.04.05\u202fPM.png",
    undefined,
  ],
  [
    "the second macOS screenshot in a second",
    "Screenshot 2026-01-02 at 3.04.05\u202fPM (2).png",
    undefined,
  ],
  [
    "older macOS, an ordinary space",
    "Screen Shot 2021-05-06 at 9.15.30 AM.png",
    undefined,
  ],
  [
    "macOS in French",
    "Capture d\u2019\u00e9cran 2026-01-02 \u00e0 15.04.05.png",
    undefined,
  ],
  ["macOS in German", "Bildschirmfoto 2026-01-02 um 15.04.05.png", undefined],
  [
    "macOS in Japanese",
    "スクリーンショット 2026-01-02 15.04.05.png",
    undefined,
  ],
  [
    "macOS screen recording",
    "Screen Recording 2026-01-02 at 3.04.05\u202fPM.mov",
    undefined,
  ],
  ["Windows screenshot", "Screenshot 2026-01-02 150405.png", undefined],
  ["Android screenshot", "Screenshot_20260102-150405_Maps.jpg", undefined],
  ["iPhone photo", "IMG_4032.HEIC", undefined],
  ["Pixel photo", "PXL_20260102_150405123.MP.jpg", undefined],
  ["WhatsApp", "WhatsApp Image 2026-01-02 at 15.04.05.jpeg", undefined],
  ["Signal", "signal-2026-01-02-15-04-05-123.jpg", undefined],
  ["Zoom", "GMT20260102-150405_Recording_1920x1080.mp4", undefined],
  ["browser copy", "report (1).pdf", undefined],
  ["Windows copy", "report - Copy (2).docx", undefined],
  ["Google Docs copy", "Copy of Budget 2026.xlsx", undefined],
  ["encoded by a browser", "My%20Report%202026.pdf", undefined],
];

/** Names that people type, with at most two spaces in each place. */
const typedNames: ReadonlyArray<OrdinaryName> = [
  ["one space after a full stop", "St. John vs. Smith.pdf", undefined],
  ["space before the ending", "Invoice 2026 .pdf", undefined],
  ["space after a dash", "Smith - CV - final.docx", undefined],
  ["ampersand", "Terms & Conditions.pdf", undefined],
  ["percentage", "50%fat.jpg", undefined],
  ["narrow space between digits", "Total 12\u202f500 EUR.xlsx", undefined],
  ["two spaces after a full stop", "Smith v. Jones.  Brief.pdf", undefined],
  ["two spaces by accident", "Invoice  2026.pdf", undefined],
  ["two spaces after a dash", "Track 01 -  Intro.mp3", undefined],
  ["two spaces where a word went", "Report  (final).docx", undefined],
  ["two spaces before the ending", "scan  .pdf", undefined],
  ["ls -l date", "backup Jan  2 2026.tar.gz", undefined],
  ["thin space before a unit", "Sample 10\u2009mg.csv", undefined],
];

/** Spaces and joiners where a language needs them. */
const languageNames: ReadonlyArray<OrdinaryName> = [
  ["French, before !", "Joyeux No\u00ebl\u00a0!.jpg", undefined],
  ["French, narrow", "Bonne ann\u00e9e\u202f!.jpg", undefined],
  ["French, before ;", "Budget\u00a0; annexe.pdf", undefined],
  ["French, quotes", "\u00ab\u00a0Le Horla\u00a0\u00bb.epub", undefined],
  ["French, a typed space and U+00A0", "Bravo \u00a0!.jpg", undefined],
  ["French, number", "Facture n\u00ba\u00a012.pdf", undefined],
  ["Spanish", "\u00a1Feliz cumplea\u00f1os!.jpg", undefined],
  ["Portuguese", "Declara\u00e7\u00e3o de renda.pdf", undefined],
  ["Czech", "P\u0159\u00edloha \u010d.\u00a05.pdf", undefined],
  ["Polish", "Zaświadczenie o zarobkach.pdf", undefined],
  ["Turkish", "Fatura \u0130stanbul \u0131\u015f\u0131k.pdf", undefined],
  ["Greek", "Βιογραφικό σημείωμα.pdf", undefined],
  ["Russian", "Договор №\u00a05 от 02.01.2026.docx", undefined],
  ["Japanese, U+3000", "会議\u3000資料\u30002026.pdf", undefined],
  ["Japanese, two U+3000", "議事録\u3000\u3000最終.docx", undefined],
  ["Japanese person", "山田\u3000太郎_履歴書.xlsx", undefined],
  ["Chinese", "合同（最终版）.docx", undefined],
  ["Korean", "이력서 최종.hwp", undefined],
  ["Vietnamese", "Hợp đồng thuê nhà.pdf", undefined],
  ["Thai", "ใบเสร็จรับเงิน.pdf", undefined],
  ["Khmer", "របាយការណ៍.pdf", undefined],
  ["Arabic", "السيرة الذاتية.pdf", undefined],
  ["Arabic with vowels", "القُرْآن الكَرِيم.pdf", undefined],
  ["Quran verse, U+06DD", "البقرة \u06dd٢٥٥.pdf", undefined],
  ["Arabic number sign", "\u0600١٢.pdf", undefined],
  ["Arabic year sign", "\u0601١٤٤٦.pdf", undefined],
  ["Persian, U+200C", "گزارش می\u200cخواهم.pdf", undefined],
  ["Persian plural", "کتاب\u200cها.docx", undefined],
  ["Urdu", "درخواست برائے چھٹی.pdf", undefined],
  ["Hebrew", "חוזה שכירות.pdf", undefined],
  ["Hindi", "रिपोर्ट 2026.pdf", undefined],
  ["Hindi, U+200D", "क्\u200dषमा.pdf", undefined],
  ["Marathi, U+200D", "दुसऱ्या.pdf", undefined],
  ["Bengali", "প্রতিবেদন.pdf", undefined],
  ["Sinhala, U+200D", "ශ්\u200dරී ලංකා.pdf", undefined],
  ["Tamil", "அறிக்கை.pdf", undefined],
];

const emojiNames: ReadonlyArray<OrdinaryName> = [
  ["heart, U+FE0F", "love \u2764\ufe0f.png", undefined],
  ["family", "\u{1f468}\u200d\u{1f469}\u200d\u{1f467} trip.jpg", undefined],
  ["technologist", "\u{1f469}\u{1f3fd}\u200d\u{1f4bb}.png", undefined],
  ["keycap", "step 1\ufe0f\u20e3.png", undefined],
  ["flag", "\u{1f1eb}\u{1f1f7} visa.pdf", undefined],
  ["at both ends", "\u{1f389}party\u{1f389}", undefined],
];

/** Harmless names that the check refuses, which is the price of its rules. */
const refusedNames: ReadonlyArray<OrdinaryName> = [
  ["three spaces by accident", "Invoice   2026.pdf", spaceAt(7)],
  ["columns lined up with spaces", "Plan A    v2.docx", spaceAt(6)],
  ["Japanese, three U+3000", "議事録\u3000\u3000\u3000最終.docx", spaceAt(3)],
  ["Japanese, indented title", "\u3000はじめに.txt", leading],
  ["pasted from a web page, before", "\u00a0Invoice.pdf", leading],
  ["pasted, after, with no ending", "Invoice 2026\u00a0", spaceAt(12)],
  ["braille with a blank cell", "\u2803\u2800\u2807.brf", invisibleAt(1)],
  ["soft hyphen", "Donau\u00addampf.pdf", invisibleAt(5)],
  ["Persian joiner before the ending", "نامه\u200c.pdf", invisibleAt(4)],
  ["Unicode BOM first", "\ufeffexport.csv", invisibleAt(0)],
];

/** Realistic names with their exact answers. */
export const ordinaryNames: ReadonlyArray<OrdinaryName> = [
  ...toolNames,
  ...typedNames,
  ...languageNames,
  ...emojiNames,
  ...refusedNames,
];
