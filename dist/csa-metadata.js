// CSA V2.2 header metadata semantics: canonical keys, typed view.
// Canonical $-keys defined by the CSA record format.
export const CSA_METADATA_KEYS = [
    "$EVENT",
    "$SITE",
    "$START_TIME",
    "$END_TIME",
    "$TIME_LIMIT",
    "$OPENING",
    "$TIME",
    "$TIME+",
    "$TIME-",
];
// Whether a metadata key is a canonical CSA $-key.
export function isCsaMetadataKey(key) {
    return CSA_METADATA_KEYS.includes(key);
}
// Canonical key to typed field name.
const FIELD_OF = {
    $EVENT: "event",
    $SITE: "site",
    $START_TIME: "startTime",
    $END_TIME: "endTime",
    $TIME_LIMIT: "timeLimit",
    $OPENING: "opening",
    $TIME: "time",
    "$TIME+": "senteTime",
    "$TIME-": "goteTime",
};
// Typed field name to canonical key.
const KEY_OF = {
    event: "$EVENT",
    site: "$SITE",
    startTime: "$START_TIME",
    endTime: "$END_TIME",
    timeLimit: "$TIME_LIMIT",
    opening: "$OPENING",
    time: "$TIME",
    senteTime: "$TIME+",
    goteTime: "$TIME-",
};
// Read raw preserved metadata as a typed CSA header.
export function csaMetadata(metadata) {
    const out = { extra: {} };
    for (const [key, value] of Object.entries(metadata ?? {})) {
        if (key === "N+") {
            out.senteName = value;
        }
        else if (key === "N-") {
            out.goteName = value;
        }
        else if (isCsaMetadataKey(key)) {
            out[FIELD_OF[key]] = value;
        }
        else {
            out.extra[key] = value;
        }
    }
    return out;
}
// Write a typed CSA header back to raw preserved metadata.
export function toCsaMetadata(meta) {
    const out = {};
    if (meta.senteName !== undefined) {
        out["N+"] = meta.senteName;
    }
    if (meta.goteName !== undefined) {
        out["N-"] = meta.goteName;
    }
    for (const [field, key] of Object.entries(KEY_OF)) {
        const value = meta[field];
        if (value !== undefined) {
            out[key] = value;
        }
    }
    for (const [key, value] of Object.entries(meta.extra)) {
        out[key] = value;
    }
    return out;
}
// Parse $TIME_LIMIT "hh:mm+ss" strictly; null when malformed.
export function parseCsaTimeLimit(text) {
    const match = /^(\d\d):([0-5]\d)\+(\d\d)$/.exec(text);
    if (!match) {
        return null;
    }
    return {
        mainSeconds: Number(match[1]) * 3600 + Number(match[2]) * 60,
        byoyomiSeconds: Number(match[3]),
    };
}
// Days in a month, leap years included.
function daysInMonth(year, month) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}
// Parse "yyyy/mm/dd hh:mm:ss" strictly; null when malformed.
export function parseCsaDateTime(text) {
    const match = /^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(text);
    if (!match) {
        return null;
    }
    const value = {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
        hour: Number(match[4]),
        minute: Number(match[5]),
        second: Number(match[6]),
    };
    const valid = value.month >= 1 &&
        value.month <= 12 &&
        value.day >= 1 &&
        value.day <= daysInMonth(value.year, value.month) &&
        value.hour <= 23 &&
        value.minute <= 59 &&
        value.second <= 59;
    return valid ? value : null;
}
