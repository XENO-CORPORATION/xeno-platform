// XENO Display wire protocol (XDF1) parser & WebCodecs configuration helper.
// Synced from `xeno-compute/display-client/src/protocol.mjs` (matches `display-host/src/protocol.rs` byte for byte).

export const XDF_MAGIC_0 = 0x58; // 'X'
export const XDF_MAGIC_1 = 0x44; // 'D'
export const XDF_MAGIC_2 = 0x46; // 'F'
export const XDF_MAGIC_3 = 0x31; // '1'
export const XDF_HEADER_LEN = 24;

export const CODEC_H264 = 1;
export const CODEC_HEVC = 2;
export const CODEC_AV1 = 3;

export const FLAG_KEYFRAME = 1 << 0;
export const FLAG_ZERO_COPY = 1 << 1;
export const FLAG_VIRTUAL_DISPLAY = 1 << 2;

export function codecNameFromId(id) {
  if (id === CODEC_H264) return 'h264';
  if (id === CODEC_HEVC) return 'hevc';
  if (id === CODEC_AV1) return 'av1';
  return 'unknown';
}

/**
 * Unpack a 24-byte big-endian XDF1 binary frame into metadata + zero-copy payload view.
 * @param {ArrayBuffer | Uint8Array} raw
 */
export function unpackXdfFrame(raw) {
  const bytes = raw instanceof Uint8Array
    ? raw
    : ArrayBuffer.isView(raw)
      ? new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)
      : new Uint8Array(raw);

  if (bytes.byteLength < XDF_HEADER_LEN) return null;
  if (
    bytes[0] !== XDF_MAGIC_0 ||
    bytes[1] !== XDF_MAGIC_1 ||
    bytes[2] !== XDF_MAGIC_2 ||
    bytes[3] !== XDF_MAGIC_3
  ) {
    return null;
  }

  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const codecId = dv.getUint8(4);
  const flags = dv.getUint8(5);
  const width = dv.getUint16(6, false);
  const height = dv.getUint16(8, false);
  const seq = dv.getUint32(10, false);
  const captureTsUs = Number(dv.getBigUint64(14, false));
  const encodeUs = dv.getUint16(22, false) * 10;
  const payload = bytes.subarray(XDF_HEADER_LEN);

  return {
    codecId,
    codec: codecNameFromId(codecId),
    keyframe: (flags & FLAG_KEYFRAME) !== 0,
    zeroCopy: (flags & FLAG_ZERO_COPY) !== 0,
    virtualDisplay: (flags & FLAG_VIRTUAL_DISPLAY) !== 0,
    width,
    height,
    seq,
    captureTsUs,
    encodeUs,
    payload,
  };
}

/**
 * Scan an H.264 Annex-B access unit for the SPS NAL (type 7) and construct the exact
 * RFC 6381 `avc1.PPCCLL` WebCodecs codec string (supports 1080p/1440p/4K High/Main/Baseline).
 * @param {Uint8Array} annexB
 * @returns {string | null}
 */
export function extractH264CodecString(annexB) {
  const len = annexB.byteLength;
  for (let i = 0; i + 4 < len; i++) {
    if (annexB[i] === 0 && annexB[i + 1] === 0) {
      let nalStart = -1;
      if (annexB[i + 2] === 1) {
        nalStart = i + 3;
      } else if (annexB[i + 2] === 0 && annexB[i + 3] === 1) {
        nalStart = i + 4;
      }
      if (nalStart > 0 && nalStart + 3 < len) {
        const nalType = annexB[nalStart] & 0x1f;
        if (nalType === 7) {
          const profile = annexB[nalStart + 1].toString(16).padStart(2, '0');
          const compat = annexB[nalStart + 2].toString(16).padStart(2, '0');
          const level = annexB[nalStart + 3].toString(16).padStart(2, '0');
          return `avc1.${profile}${compat}${level}`;
        }
        i = nalStart;
      }
    }
  }
  return null;
}

/**
 * Build a low-latency WebCodecs `VideoDecoderConfig` for an XDF1 keyframe.
 * @param {ReturnType<typeof unpackXdfFrame>} frame
 */
export function deriveWebCodecsConfig(frame) {
  if (!frame) return null;
  const base = {
    codedWidth: frame.width,
    codedHeight: frame.height,
    hardwareAcceleration: 'prefer-hardware',
    optimizeForLatency: true,
  };

  if (frame.codecId === CODEC_H264) {
    const codec = extractH264CodecString(frame.payload) || 'avc1.640033';
    return { ...base, codec, avc: { format: 'annexb' } };
  }
  if (frame.codecId === CODEC_HEVC) {
    return { ...base, codec: 'hvc1.1.6.L153.B0', hevc: { format: 'annexb' } };
  }
  if (frame.codecId === CODEC_AV1) {
    return { ...base, codec: 'av01.0.08M.08' };
  }
  return null;
}

/**
 * Compute normalized [0..1] display coordinates from a PointerEvent on a fitted canvas/element,
 * accounting for letterboxing / object-fit: contain.
 */
export function mapClientPointToNormalized(clientX, clientY, elementRect, videoWidth, videoHeight) {
  if (!elementRect || elementRect.width <= 0 || elementRect.height <= 0) {
    return { x: 0.5, y: 0.5, inside: false };
  }
  const vw = videoWidth > 0 ? videoWidth : elementRect.width;
  const vh = videoHeight > 0 ? videoHeight : elementRect.height;
  const elemAspect = elementRect.width / elementRect.height;
  const vidAspect = vw / vh;

  let drawW = elementRect.width;
  let drawH = elementRect.height;
  let offX = 0;
  let offY = 0;
  if (elemAspect > vidAspect) {
    drawW = elementRect.height * vidAspect;
    offX = (elementRect.width - drawW) / 2;
  } else if (elemAspect < vidAspect) {
    drawH = elementRect.width / vidAspect;
    offY = (elementRect.height - drawH) / 2;
  }

  const localX = clientX - elementRect.left - offX;
  const localY = clientY - elementRect.top - offY;
  const inside = localX >= 0 && localX <= drawW && localY >= 0 && localY <= drawH;
  const x = Math.min(1, Math.max(0, localX / Math.max(1, drawW)));
  const y = Math.min(1, Math.max(0, localY / Math.max(1, drawH)));
  return { x, y, inside };
}
