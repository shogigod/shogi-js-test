export type Color = "sente" | "gote";
export type BaseKind = "P" | "L" | "N" | "S" | "G" | "B" | "R" | "K";
export type PromotedKind = "+P" | "+L" | "+N" | "+S" | "+B" | "+R";
export type PieceKind = BaseKind | PromotedKind;
export interface Piece {
    color: Color;
    kind: PieceKind;
}
export interface Square {
    file: number;
    rank: number;
}
export type Hand = Partial<Record<Exclude<BaseKind, "K">, number>>;
export interface Position {
    board: (Piece | null)[];
    hands: Record<Color, Hand>;
    turn: Color;
    moveNumber: number;
}
export type Move = {
    kind: "move";
    from: Square;
    to: Square;
    promote: boolean;
} | {
    kind: "drop";
    piece: Exclude<BaseKind, "K">;
    to: Square;
};
export interface Variation {
    branchAt: number;
    moves: Move[];
    result?: string;
}
export interface Game {
    initial: Position;
    moves: Move[];
    result?: string;
    metadata?: Record<string, string>;
    moveTimes?: (string | null)[];
    moveComments?: (string | null)[];
    variations?: string;
    variationGames?: Variation[];
    headerComments?: string[];
}
export declare function opponent(color: Color): Color;
export declare function squareIndex(square: Square): number;
export declare function indexSquare(index: number): Square;
export declare function sameSquare(a: Square, b: Square): boolean;
