// gzip for saves and bug reports, with the built-in CompressionStream (browsers and Node 18+).
async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
export const gzip = bytes => pipe(bytes, new CompressionStream('gzip'));
export const gunzip = bytes => pipe(bytes, new DecompressionStream('gzip'));

/** Object -> gzipped JSON bytes. */
export async function pack(obj) { return gzip(new TextEncoder().encode(JSON.stringify(obj))); }

/** Gzipped (or plain) JSON bytes -> object. Throws a plain Error with a clear message on junk. */
export async function unpack(bytes) {
  let text;
  try {
    text = bytes[0] === 0x1f && bytes[1] === 0x8b ? new TextDecoder().decode(await gunzip(bytes)) : new TextDecoder().decode(bytes);
  } catch { throw new Error('the file is damaged (it could not be unpacked)'); }
  try { return JSON.parse(text); } catch { throw new Error('the file is damaged or not a Stoomlijn file'); }
}
