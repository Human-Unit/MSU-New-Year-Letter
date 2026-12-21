// V2/V3 reserve space for 16 individual messages, names and JSON framing.
// Keep the smaller single-card limit and the original V1 format unchanged.
export const singleCardBytes = 8192;
export const rouletteBytes = 32 * 1024;

// Uncompressed snapshot + flag, key, IV and AES-GCM tag, in unpadded base64url.
export const maxTokenChars = Math.ceil((rouletteBytes + 1 + 16 + 12 + 16) * 4 / 3);
export const maxTailChars = maxTokenChars - 24; // 43727, mirrored by links_tail_check
export const maxRequestBytes = maxTailChars + 128; // JSON envelope, design and version
