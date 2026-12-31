export declare const CSA_METADATA_KEYS: readonly ["$EVENT", "$SITE", "$START_TIME", "$END_TIME", "$TIME_LIMIT", "$OPENING", "$TIME", "$TIME+", "$TIME-"];
export type CsaMetadataKey = (typeof CSA_METADATA_KEYS)[number];
export declare function isCsaMetadataKey(key: string): key is CsaMetadataKey;
export interface CsaMetadata {
    senteName?: string;
    goteName?: string;
    event?: string;
    site?: string;
    startTime?: string;
    endTime?: string;
    timeLimit?: string;
    opening?: string;
    time?: string;
    senteTime?: string;
    goteTime?: string;
    extra: Record<string, string>;
}
export declare function csaMetadata(metadata: Record<string, string> | undefined): CsaMetadata;
export declare function toCsaMetadata(meta: CsaMetadata): Record<string, string>;
export interface CsaTimeLimit {
    mainSeconds: number;
    byoyomiSeconds: number;
}
export declare function parseCsaTimeLimit(text: string): CsaTimeLimit | null;
export interface CsaDateTime {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
}
export declare function parseCsaDateTime(text: string): CsaDateTime | null;
