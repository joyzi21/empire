"use strict";
// Synchronous localStorage. Lossless UTF-16 LZ references in independent 32 Ki-character blocks.
// A literal '~' becomes '~~'. Other references are '~' + (source+128) + (length+128).
const blockSize = 32768,
  maxBlocks = 1024;
function packBlock(text, table) {
  table.fill(-1);
  let result = "",
    start = 0;
  for (let i = 0; i < text.length; i++) {
    const k =
      ((text.charCodeAt(i) * 31 + text.charCodeAt(i + 1)) * 961 +
        text.charCodeAt(i + 2) * 31 +
        text.charCodeAt(i + 3)) &
      65535;
    const source = table[k];
    table[k] = i;
    let n = 0;
    if (source >= 0)
      while (
        i + n < text.length &&
        source + n < i &&
        text.charCodeAt(i + n) === text.charCodeAt(source + n)
      )
        n++;
    if (n >= 5) {
      if (source + n === i) table[k] = source;
      result +=
        text.slice(start, i) + "~" + String.fromCharCode(source + 128, n + 128);
      start = i + n;
      i += n - 1;
    } else if (text[i] === "~") {
      result += text.slice(start, i) + "~~";
      start = i + 1;
    }
  }
  return result + text.slice(start);
}
function unpackBlock(text) {
  if (typeof text !== "string" || text.length > 2 * blockSize)
    throw Error("block size");
  // Array avoids repeatedly flattening an expanding string.
  const out = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "~") out.push(text[i]);
    else if (text[++i] === "~") out.push("~");
    else {
      const start = text.charCodeAt(i) - 128,
        length = text.charCodeAt(++i) - 128;
      if (!(
        start >= 0 &&
        length >= 5 &&
        start + length <= out.length &&
        out.length + length <= blockSize
      ))
        throw Error("bad reference");
      for (let j = 0; j < length; j++) out.push(out[start + j]);
    }
    if (out.length > blockSize) throw Error("overflow");
  }
  return out.join("");
}
function encodeSave(data) {
  const saveMode = DEV ? "dev" : "play",
    raw = JSON.stringify({ ...data, last: 0, saveMode });
  if (raw.length < 750000 || raw.length > maxBlocks * blockSize) return raw;
  const packed = [],
    table = new Int32Array(65536);
  for (let i = 0; i < raw.length; i += blockSize)
    packed.push(packBlock(raw.slice(i, i + blockSize), table));
  const json = JSON.stringify({ version: 1, saveMode, packed });
  return json.length < raw.length ? json : raw;
}
function readPayload(raw) {
  const x = JSON.parse(raw);
  if (x?.packed == null) return x;
  if (
    x.version !== 1 ||
    x.saveMode !== (DEV ? "dev" : "play") ||
    !Array.isArray(x.packed) ||
    x.packed.length > maxBlocks
  )
    throw Error("archive");
  const data = JSON.parse(x.packed.map(unpackBlock).join(""));
  if (data.saveMode !== x.saveMode || data.packed != null) throw Error("mode");
  return data;
}
