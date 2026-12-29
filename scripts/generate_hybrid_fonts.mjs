import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Generates spec-compliant WOFF 1.0 (TrueType-flavored OpenType) font binaries for:
 *  - Hybrid_b.woff  ('Hybrid Bold')
 *  - hybrid_o.woff  ('hybrid Outline')
 * matching the CufonFonts @font-face declarations in style.css / example.html.
 */

function u16(val) {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(val & 0xffff, 0);
  return b;
}

function i16(val) {
  const b = Buffer.alloc(2);
  const v = ((val & 0xffff) ^ 0x8000) - 0x8000;
  b.writeInt16BE(v, 0);
  return b;
}

function u32(val) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(val >>> 0, 0);
  return b;
}

function pad4(buf) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, 0)]);
}

function calcOpenTypeChecksum(buf) {
  const padded = pad4(buf);
  let sum = 0;
  for (let i = 0; i < padded.length; i += 4) {
    sum = (sum + padded.readUInt32BE(i)) >>> 0;
  }
  return sum;
}

/**
 * Encodes a single simple TrueType glyph from an array of clockwise/counter-clockwise contours.
 * In TrueType:
 *  - Outer contours are CLOCKWISE (in y-up coordinates)
 *  - Inner cutout contours (for outline/hollow letters) are COUNTER-CLOCKWISE
 */
function encodeSimpleGlyph(contours) {
  if (!contours || contours.length === 0) {
    return Buffer.alloc(0);
  }

  let xMin = 32767;
  let yMin = 32767;
  let xMax = -32768;
  let yMax = -32768;

  const endPtsOfContours = [];
  const allPoints = [];

  for (const contour of contours) {
    for (const [x, y] of contour) {
      if (x < xMin) xMin = x;
      if (y < yMin) yMin = y;
      if (x > xMax) xMax = x;
      if (y > yMax) yMax = y;
      allPoints.push([Math.round(x), Math.round(y)]);
    }
    endPtsOfContours.push(allPoints.length - 1);
  }

  const header = Buffer.concat([
    i16(contours.length),
    i16(xMin),
    i16(yMin),
    i16(xMax),
    i16(yMax),
  ]);

  const endPtsBuf = Buffer.concat(endPtsOfContours.map((pt) => u16(pt)));
  const insLenBuf = u16(0); // 0 instructions

  // Flag 0x01 = on-curve point, short/long coordinates:
  // Using flag 0x01 (on-curve, 16-bit signed delta x, 16-bit signed delta y) for simplicity and 100% compatibility
  const flagsBuf = Buffer.alloc(allPoints.length, 0x01);

  const xCoords = [];
  const yCoords = [];
  let prevX = 0;
  let prevY = 0;
  for (const [x, y] of allPoints) {
    xCoords.push(i16(x - prevX));
    yCoords.push(i16(y - prevY));
    prevX = x;
    prevY = y;
  }

  return pad4(
    Buffer.concat([header, endPtsBuf, insLenBuf, flagsBuf, ...xCoords, ...yCoords])
  );
}

/**
 * Helper to create a clockwise rectangle [x1, y1] -> [x2, y2] in Y-up space
 */
function cwRect(x1, y1, x2, y2) {
  return [
    [x1, y1],
    [x1, y2],
    [x2, y2],
    [x2, y1],
  ];
}

/**
 * Helper to create a counter-clockwise rectangle (inner cutout)
 */
function ccwRect(x1, y1, x2, y2) {
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ];
}

/**
 * Helper to convert a solid clockwise polygon into an outline contour pair (outer CW + inset CCW)
 */
function makeOutlineFromRects(solidContours, isOutline) {
  if (!isOutline) return solidContours;
  const result = [];
  const inset = 28;
  for (const poly of solidContours) {
    result.push(poly);
    // Compute bounding box of poly to create a crisp architectural inner cutout if large enough
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (maxX - minX > inset * 2.2 && maxY - minY > inset * 2.2) {
      result.push(ccwRect(minX + inset, minY + inset, maxX - inset, maxY - inset));
    }
  }
  return result;
}

/**
 * Builds modular geometric Hybrid Bold / Hybrid Outline glyph contours for ASCII + Turkish/Latin-1 chars
 * UnitsPerEm = 1000, CapHeight = 760, Ascent = 840, Descent = -160
 */
function buildHybridGlyphContours(char, isOutline) {
  const ch = char.toUpperCase();
  const s = 148; // Bold modular stem thickness
  const w = 620; // Standard glyph width
  const h = 760; // Cap height
  const l = 60;
  const r = l + w;
  const m = Math.round(h / 2);

  let contours = [];

  switch (ch) {
    case ' ':
      return { advanceWidth: 320, contours: [] };
    case 'R':
      contours = [
        cwRect(l, 0, l + s, h), // Left vertical pillar
        cwRect(l + s + 16, h - s, r - 30, h), // Top chamfered bar
        cwRect(r - s, m + 20, r, h - 30), // Right upper bowl wall
        cwRect(l + s + 16, m, r - 30, m + s), // Middle crossbar
        // Angled architectural leg
        [
          [l + s + 70, m - 10],
          [l + s + 210, m - 10],
          [r + 10, 0],
          [r - s + 10, 0],
        ],
      ];
      break;
    case 'E':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 18, h - s, r, h),
        cwRect(l + s + 18, m - Math.round(s / 2), r - 50, m + Math.round(s / 2)),
        cwRect(l + s + 18, 0, r, s),
      ];
      break;
    case 'S':
      contours = [
        cwRect(l, h - s, r, h),
        cwRect(l, m - Math.round(s / 2), l + s, h - s - 12),
        cwRect(l, m - Math.round(s / 2), r, m + Math.round(s / 2)),
        cwRect(r - s, s + 12, r, m - Math.round(s / 2) - 12),
        cwRect(l, 0, r, s),
      ];
      break;
    case 'C':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r, h),
        cwRect(l + s + 16, 0, r, s),
      ];
      break;
    case 'I':
    case 'İ':
    case 'I':
      return {
        advanceWidth: 340,
        contours: makeOutlineFromRects([cwRect(96, 0, 96 + s, h)], isOutline),
      };
    case 'P':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r - 20, h),
        cwRect(r - s, m, r, h - 20),
        cwRect(l + s + 16, m, r - s - 12, m + s),
      ];
      break;
    case 'T':
      contours = [
        cwRect(l, h - s, r, h),
        cwRect(l + Math.round((w - s) / 2), 0, l + Math.round((w + s) / 2), h - s - 14),
      ];
      break;
    case 'N':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(r - s, 0, r, h),
        [
          [l + s + 14, h],
          [l + s + 135, h],
          [r - s - 14, 0],
          [r - s - 135, 0],
        ],
      ];
      break;
    case 'G':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r, h),
        cwRect(l + s + 16, 0, r, s),
        cwRect(r - s, s + 14, r, m + 30),
        cwRect(m + 20, m - Math.round(s / 2), r - s - 12, m + Math.round(s / 2)),
      ];
      break;
    case 'H':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(r - s, 0, r, h),
        cwRect(l + s + 16, m - Math.round(s / 2), r - s - 16, m + Math.round(s / 2)),
      ];
      break;
    case 'O':
    case '0':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(r - s, 0, r, h),
        cwRect(l + s + 16, h - s, r - s - 16, h),
        cwRect(l + s + 16, 0, r - s - 16, s),
      ];
      break;
    case 'U':
      contours = [
        cwRect(l, s + 16, l + s, h),
        cwRect(r - s, s + 16, r, h),
        cwRect(l, 0, r, s),
      ];
      break;
    case 'A':
      contours = [
        cwRect(l, 0, l + s, h - 40),
        cwRect(r - s, 0, r, h - 40),
        cwRect(l + 40, h - s, r - 40, h),
        cwRect(l + s + 16, m - Math.round(s / 2), r - s - 16, m + Math.round(s / 2)),
      ];
      break;
    case 'B':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r - 30, h),
        cwRect(l + s + 16, m - Math.round(s / 2), r - 30, m + Math.round(s / 2)),
        cwRect(l + s + 16, 0, r - 30, s),
        cwRect(r - s, m + Math.round(s / 2) + 10, r, h - s - 10),
        cwRect(r - s, s + 10, r, m - Math.round(s / 2) - 10),
      ];
      break;
    case 'D':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r - 40, h),
        cwRect(l + s + 16, 0, r - 40, s),
        cwRect(r - s, 40, r, h - 40),
      ];
      break;
    case 'F':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r, h),
        cwRect(l + s + 16, m - Math.round(s / 2), r - 60, m + Math.round(s / 2)),
      ];
      break;
    case 'L':
      contours = [cwRect(l, 0, l + s, h), cwRect(l + s + 16, 0, r, s)];
      break;
    case 'M':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(r - s, 0, r, h),
        cwRect(l + Math.round((w - s) / 2), 140, l + Math.round((w + s) / 2), h - 40),
        cwRect(l + s + 12, h - s, r - s - 12, h),
      ];
      break;
    case 'V':
      contours = [
        cwRect(l, 180, l + s, h),
        cwRect(r - s, 180, r, h),
        cwRect(l + 110, 0, r - 110, 165),
      ];
      break;
    case 'W':
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(r - s, 0, r, h),
        cwRect(l + Math.round((w - s) / 2), 0, l + Math.round((w + s) / 2), h - 140),
        cwRect(l + s + 12, 0, r - s - 12, s),
      ];
      break;
    case 'X':
      contours = [
        [
          [l, h],
          [l + s + 20, h],
          [r, 0],
          [r - s - 20, 0],
        ],
        [
          [r - s - 20, h],
          [r, h],
          [l + s + 20, 0],
          [l, 0],
        ],
      ];
      break;
    case 'Y':
      contours = [
        cwRect(l, m, l + s, h),
        cwRect(r - s, m, r, h),
        cwRect(l + s + 12, m, r - s - 12, m + s),
        cwRect(l + Math.round((w - s) / 2), 0, l + Math.round((w + s) / 2), m - 12),
      ];
      break;
    case 'Z':
      contours = [
        cwRect(l, h - s, r, h),
        cwRect(l, 0, r, s),
        [
          [r - s - 20, h - s - 12],
          [r, h - s - 12],
          [l + s + 20, s + 12],
          [l, s + 12],
        ],
      ];
      break;
    default:
      contours = [
        cwRect(l, 0, l + s, h),
        cwRect(l + s + 16, h - s, r, h),
        cwRect(r - s, 0, r, h - s - 16),
        cwRect(l + s + 16, 0, r - s - 16, s),
      ];
      break;
  }

  return {
    advanceWidth: 740,
    contours: makeOutlineFromRects(contours, isOutline),
  };
}

export function buildHybridWoffBuffer(familyName, styleName, isOutline) {
  // Build character set: ASCII 32..126 plus Ş, ş, İ, ı
  const codepoints = [];
  for (let cp = 32; cp <= 126; cp++) codepoints.push(cp);
  codepoints.push(0x0130, 0x0131, 0x015e, 0x015f);
  codepoints.sort((a, b) => a - b);

  // Glyph 0 = .notdef
  const glyphs = [
    {
      advanceWidth: 600,
      buf: encodeSimpleGlyph([cwRect(60, 0, 540, 740), ccwRect(140, 80, 460, 660)]),
    },
  ];

  const charToGlyphIndex = new Map();
  for (const cp of codepoints) {
    const ch = String.fromCodePoint(cp);
    const { advanceWidth, contours } = buildHybridGlyphContours(ch, isOutline);
    const glyphIndex = glyphs.length;
    glyphs.push({
      advanceWidth,
      buf: encodeSimpleGlyph(contours),
    });
    charToGlyphIndex.set(cp, glyphIndex);
  }

  const numGlyphs = glyphs.length;

  // 1. Build 'glyf' and 'loca' (long format = UInt32 offsets)
  const locaParts = [];
  const glyfParts = [];
  let currentGlyfOffset = 0;
  for (const g of glyphs) {
    locaParts.push(u32(currentGlyfOffset));
    glyfParts.push(g.buf);
    currentGlyfOffset += g.buf.length;
  }
  locaParts.push(u32(currentGlyfOffset));

  const glyfTable = Buffer.concat(glyfParts);
  const locaTable = Buffer.concat(locaParts);

  // 2. Build 'hmtx'
  const hmtxParts = glyphs.map((g) => Buffer.concat([u16(g.advanceWidth), i16(60)]));
  const hmtxTable = Buffer.concat(hmtxParts);

  // 3. Build 'head' (54 bytes)
  const headTable = Buffer.alloc(54, 0);
  headTable.writeUInt32BE(0x00010000, 0); // version 1.0
  headTable.writeUInt32BE(0x00010000, 4); // fontRevision 1.0
  headTable.writeUInt32BE(0, 8); // checkSumAdjustment
  headTable.writeUInt32BE(0x5f0f3cf5, 12); // magicNumber
  headTable.writeUInt16BE(0x000b, 16); // flags
  headTable.writeUInt16BE(1000, 18); // unitsPerEm = 1000
  headTable.writeInt16BE(0, 36); // xMin
  headTable.writeInt16BE(-160, 38); // yMin
  headTable.writeInt16BE(740, 40); // xMax
  headTable.writeInt16BE(840, 42); // yMax
  headTable.writeUInt16BE(isOutline ? 0 : 1, 44); // macStyle
  headTable.writeUInt16BE(8, 46); // lowestRecPPEM
  headTable.writeInt16BE(2, 48); // fontDirectionHint
  headTable.writeInt16BE(1, 50); // indexToLocFormat = 1 (long 32-bit offsets)
  headTable.writeInt16BE(0, 52); // glyphDataFormat

  // 4. Build 'hhea' (36 bytes)
  const hheaTable = Buffer.alloc(36, 0);
  hheaTable.writeUInt32BE(0x00010000, 0);
  hheaTable.writeInt16BE(840, 4); // Ascender
  hheaTable.writeInt16BE(-160, 6); // Descender
  hheaTable.writeInt16BE(0, 8); // LineGap
  hheaTable.writeUInt16BE(740, 10); // advanceWidthMax
  hheaTable.writeInt16BE(0, 12);
  hheaTable.writeInt16BE(0, 14);
  hheaTable.writeInt16BE(740, 16);
  hheaTable.writeInt16BE(1, 18);
  hheaTable.writeInt16BE(0, 20);
  hheaTable.writeUInt16BE(numGlyphs, 34); // numberOfHMetrics

  // 5. Build 'maxp' (32 bytes, version 1.0)
  const maxpTable = Buffer.alloc(32, 0);
  maxpTable.writeUInt32BE(0x00010000, 0);
  maxpTable.writeUInt16BE(numGlyphs, 4);
  maxpTable.writeUInt16BE(64, 6); // maxPoints
  maxpTable.writeUInt16BE(16, 8); // maxContours

  // 6. Build 'OS/2' (96 bytes, version 4)
  const os2Table = Buffer.alloc(96, 0);
  os2Table.writeUInt16BE(4, 0); // version
  os2Table.writeInt16BE(700, 2); // xAvgCharWidth
  os2Table.writeUInt16BE(isOutline ? 400 : 700, 4); // usWeightClass
  os2Table.writeUInt16BE(5, 6); // usWidthClass (Medium)
  os2Table.writeUInt16BE(0, 8); // fsType (Installable)
  os2Table.writeInt16BE(650, 10);
  os2Table.writeInt16BE(600, 12);
  os2Table.writeInt16BE(0, 14);
  os2Table.writeInt16BE(140, 16);
  os2Table.writeInt16BE(650, 18);
  os2Table.writeInt16BE(600, 20);
  os2Table.writeInt16BE(0, 22);
  os2Table.writeInt16BE(480, 24);
  os2Table.writeInt16BE(50, 26);
  os2Table.writeInt16BE(260, 28);
  os2Table.writeUInt16BE(isOutline ? 0x0040 : 0x0020, 62); // fsSelection
  os2Table.writeUInt16BE(32, 64); // usFirstCharIndex
  os2Table.writeUInt16BE(0x015f, 66); // usLastCharIndex
  os2Table.writeInt16BE(840, 68); // sTypoAscender
  os2Table.writeInt16BE(-160, 70); // sTypoDescender
  os2Table.writeInt16BE(0, 72); // sTypoLineGap
  os2Table.writeUInt16BE(840, 74); // usWinAscent
  os2Table.writeUInt16BE(160, 76); // usWinDescent
  os2Table.writeUInt32BE(1, 78); // ulCodePageRange1
  os2Table.writeInt16BE(540, 86); // sxHeight
  os2Table.writeInt16BE(760, 88); // sCapHeight

  // 7. Build 'post' (32 bytes, version 3.0)
  const postTable = Buffer.alloc(32, 0);
  postTable.writeUInt32BE(0x00030000, 0);
  postTable.writeInt16BE(-100, 8); // underlinePosition
  postTable.writeInt16BE(50, 10); // underlineThickness

  // 8. Build 'cmap' (Format 4 subtable for Unicode BMP)
  const segCount = codepoints.length + 1;
  const endCodes = [...codepoints.map((cp) => u16(cp)), u16(0xffff)];
  const startCodes = [...codepoints.map((cp) => u16(cp)), u16(0xffff)];
  const idDeltas = [
    ...codepoints.map((cp) => {
      const gid = charToGlyphIndex.get(cp) || 0;
      return i16((gid - cp) & 0xffff);
    }),
    i16(1),
  ];
  const idRangeOffsets = new Array(segCount).fill(0).map(() => u16(0));

  const searchRange = 2 * Math.pow(2, Math.floor(Math.log2(segCount)));
  const entrySelector = Math.floor(Math.log2(searchRange / 2));
  const rangeShift = 2 * segCount - searchRange;

  const format4Body = Buffer.concat([
    ...endCodes,
    u16(0), // reservedPad
    ...startCodes,
    ...idDeltas,
    ...idRangeOffsets,
  ]);
  const format4Len = 14 + format4Body.length;
  const format4Header = Buffer.concat([
    u16(4),
    u16(format4Len),
    u16(0),
    u16(segCount * 2),
    u16(searchRange),
    u16(entrySelector),
    u16(rangeShift),
  ]);
  const cmapTable = Buffer.concat([
    u16(0), // version
    u16(1), // numTables = 1
    u16(3), // platformID = 3 (Windows)
    u16(1), // encodingID = 1 (Unicode BMP)
    u32(12), // offset
    format4Header,
    format4Body,
  ]);

  // 9. Build 'name' table
  const psName = familyName.replace(/\s+/g, '');
  const nameRecordsData = [
    [1, familyName],
    [2, styleName],
    [3, `${familyName} 1.000`],
    [4, familyName],
    [5, 'Version 1.000'],
    [6, psName],
  ];

  const stringChunks = [];
  const recordEntries = [];
  let strOffset = 0;

  for (const [nameId, str] of nameRecordsData) {
    // Encode UTF-16BE for platform 3, encoding 1, lang 0x0409
    const utf16Be = Buffer.alloc(str.length * 2);
    for (let i = 0; i < str.length; i++) {
      utf16Be.writeUInt16BE(str.charCodeAt(i), i * 2);
    }
    recordEntries.push(
      Buffer.concat([
        u16(3), // platformID
        u16(1), // encodingID
        u16(0x0409), // languageID
        u16(nameId),
        u16(utf16Be.length),
        u16(strOffset),
      ])
    );
    stringChunks.push(utf16Be);
    strOffset += utf16Be.length;
  }

  const nameHeader = Buffer.concat([
    u16(0),
    u16(recordEntries.length),
    u16(6 + recordEntries.length * 12),
  ]);
  const nameTable = Buffer.concat([nameHeader, ...recordEntries, ...stringChunks]);

  // Assemble tables sorted alphabetically by tag per WOFF 1.0 spec
  const rawTables = [
    { tag: 'OS/2', data: os2Table },
    { tag: 'cmap', data: cmapTable },
    { tag: 'glyf', data: glyfTable },
    { tag: 'head', data: headTable },
    { tag: 'hhea', data: hheaTable },
    { tag: 'hmtx', data: hmtxTable },
    { tag: 'loca', data: locaTable },
    { tag: 'maxp', data: maxpTable },
    { tag: 'name', data: nameTable },
    { tag: 'post', data: postTable },
  ].sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));

  const numTables = rawTables.length;
  const woffHeaderSize = 44;
  const dirSize = numTables * 20;

  // Compute uncompressed SFNT size
  let totalSfntSize = 12 + numTables * 16;
  for (const t of rawTables) {
    totalSfntSize += pad4(t.data).length;
  }

  let currentWoffDataOffset = woffHeaderSize + dirSize;
  const dirEntries = [];
  const dataChunks = [];

  for (const t of rawTables) {
    const origLength = t.data.length;
    const origChecksum = calcOpenTypeChecksum(t.data);
    const deflated = zlib.deflateSync(t.data);
    const useCompressed = deflated.length < origLength;
    const finalChunk = useCompressed ? deflated : t.data;
    const paddedChunk = pad4(finalChunk);

    const entry = Buffer.alloc(20);
    entry.write(t.tag, 0, 4, 'ascii');
    entry.writeUInt32BE(currentWoffDataOffset, 4);
    entry.writeUInt32BE(finalChunk.length, 8); // compLength
    entry.writeUInt32BE(origLength, 12); // origLength
    entry.writeUInt32BE(origChecksum, 16); // origChecksum

    dirEntries.push(entry);
    dataChunks.push(paddedChunk);
    currentWoffDataOffset += paddedChunk.length;
  }

  const woffHeader = Buffer.alloc(44, 0);
  woffHeader.write('wOFF', 0, 4, 'ascii'); // signature
  woffHeader.writeUInt32BE(0x00010000, 4); // flavor = TrueType
  woffHeader.writeUInt32BE(currentWoffDataOffset, 8); // length
  woffHeader.writeUInt16BE(numTables, 12); // numTables
  woffHeader.writeUInt16BE(0, 14); // reserved
  woffHeader.writeUInt32BE(totalSfntSize, 16); // totalSfntSize
  woffHeader.writeUInt16BE(1, 20); // majorVersion
  woffHeader.writeUInt16BE(0, 22); // minorVersion

  return Buffer.concat([woffHeader, ...dirEntries, ...dataChunks]);
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve('/app/applet/scripts/generate_hybrid_fonts.mjs');

if (isMain) {
  const fontsDir = path.resolve('/app/applet/public/fonts');
  const pubDir = path.resolve('/app/applet/public');
  fs.mkdirSync(fontsDir, { recursive: true });

  const boldBuf = buildHybridWoffBuffer('Hybrid Bold', 'Regular', false);
  const outlineBuf = buildHybridWoffBuffer('hybrid Outline', 'Regular', true);

  fs.writeFileSync(path.join(fontsDir, 'Hybrid_b.woff'), boldBuf);
  fs.writeFileSync(path.join(fontsDir, 'hybrid_o.woff'), outlineBuf);
  fs.writeFileSync(path.join(pubDir, 'Hybrid_b.woff'), boldBuf);
  fs.writeFileSync(path.join(pubDir, 'hybrid_o.woff'), outlineBuf);

  console.log(
    `Generated Hybrid_b.woff (${boldBuf.length} bytes) and hybrid_o.woff (${outlineBuf.length} bytes)`
  );
}
