// Shift_JIS encoding via reverse map from the platform decoder.
// Reverse Shift_JIS map built once from the platform decoder.
let shiftJisMap = null;
// Build char-to-bytes map by decoding every Shift_JIS sequence.
function buildShiftJisMap() {
    const decoder = new TextDecoder("shift_jis");
    const map = new Map();
    // Halfwidth katakana single bytes.
    for (let byte = 0xa1; byte <= 0xdf; byte++) {
        const char = decoder.decode(new Uint8Array([byte]));
        if ([...char].length === 1 && char !== "�") {
            map.set(char, [byte]);
        }
    }
    // Double-byte sequences, lead and trail ranges per JIS X 0208.
    for (let lead = 0x81; lead <= 0xfc; lead++) {
        if (lead > 0x9f && lead < 0xe0) {
            continue;
        }
        for (let trail = 0x40; trail <= 0xfc; trail++) {
            if (trail === 0x7f) {
                continue;
            }
            const char = decoder.decode(new Uint8Array([lead, trail]));
            if ([...char].length === 1 && char !== "�" && !map.has(char)) {
                map.set(char, [lead, trail]);
            }
        }
    }
    return map;
}
// Encode text as Shift_JIS bytes; unmappable characters throw.
export function encodeShiftJis(text) {
    shiftJisMap ??= buildShiftJisMap();
    const bytes = [];
    for (const char of text) {
        const code = char.codePointAt(0) ?? 0;
        if (code < 0x80) {
            bytes.push(code);
            continue;
        }
        const mapped = shiftJisMap.get(char);
        if (!mapped) {
            throw new Error(`not representable in Shift_JIS: ${char}`);
        }
        bytes.push(...mapped);
    }
    return new Uint8Array(bytes);
}
