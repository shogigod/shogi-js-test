// Core vocabulary: colors, piece kinds, squares, positions, moves.
// Opposite color.
export function opponent(color) {
    return color === "sente" ? "gote" : "sente";
}
// Board index for a square.
export function squareIndex(square) {
    return (square.rank - 1) * 9 + (9 - square.file);
}
// Square for a board index.
export function indexSquare(index) {
    return { file: 9 - (index % 9), rank: Math.floor(index / 9) + 1 };
}
// Square equality.
export function sameSquare(a, b) {
    return a.file === b.file && a.rank === b.rank;
}
