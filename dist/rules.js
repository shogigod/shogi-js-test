// Game-level rules: repetition, impasse, entering-king declaration.
import { handicapRemovedPoints } from "./handicap.js";
import { isInCheck } from "./moves.js";
import { baseKind } from "./piece.js";
import { applyMove, kingSquare } from "./position.js";
import { formatSfen } from "./sfen.js";
import { indexSquare, opponent } from "./types.js";
// Position identity for repetition: board, hands, and turn only.
export function positionKey(pos) {
    return formatSfen({ ...pos, moveNumber: 1 });
}
// Fourfold repetition is a draw, unless one side checked perpetually.
export function repetitionOutcome(game) {
    const positions = [game.initial];
    for (const move of game.moves) {
        const last = positions[positions.length - 1];
        if (last) {
            positions.push(applyMove(last, move));
        }
    }
    const final = positions[positions.length - 1] ?? game.initial;
    const key = positionKey(final);
    const indices = positions
        .map((pos, i) => (positionKey(pos) === key ? i : -1))
        .filter((i) => i >= 0);
    const occurrences = indices.length;
    if (occurrences < 4) {
        return { type: "none", occurrences };
    }
    // Moves of the cycle, from the first occurrence to the
    // fourth. Play after the fourth occurrence cannot change the
    // outcome, which was already decided there.
    const start = indices[0] ?? 0;
    const fourth = indices[3] ?? positions.length - 1;
    const perpetual = [];
    for (const color of ["sente", "gote"]) {
        let ownMoves = 0;
        let allCheck = true;
        for (let i = start; i < fourth; i++) {
            const before = positions[i];
            const after = positions[i + 1];
            if (!before || !after || before.turn !== color) {
                continue;
            }
            ownMoves += 1;
            if (!isInCheck(after, opponent(color))) {
                allCheck = false;
            }
        }
        if (ownMoves > 0 && allCheck) {
            perpetual.push(color);
        }
    }
    if (perpetual.length === 1 && perpetual[0]) {
        return { type: "perpetual-check", occurrences, loser: perpetual[0] };
    }
    return { type: "draw", occurrences, perpetualCheckers: perpetual };
}
// Enemy camp ranks for a color.
function inEnemyCamp(color, rank) {
    return color === "sente" ? rank <= 3 : rank >= 7;
}
// Declaration points: enemy-camp pieces plus hand; big 5, small 1.
export function enteringKingPoints(pos, color) {
    let points = 0;
    pos.board.forEach((cell, index) => {
        if (!cell ||
            cell.color !== color ||
            cell.kind === "K" ||
            !inEnemyCamp(color, indexSquare(index).rank)) {
            return;
        }
        const base = baseKind(cell.kind);
        points += base === "R" || base === "B" ? 5 : 1;
    });
    for (const [kind, count] of Object.entries(pos.hands[color])) {
        points += (kind === "R" || kind === "B" ? 5 : 1) * (count ?? 0);
    }
    return points;
}
// Own pieces in the enemy camp, king excluded.
export function piecesInEnemyCamp(pos, color) {
    return pos.board.filter((cell, index) => {
        return (cell?.color === color && cell.kind !== "K" && inEnemyCamp(color, indexSquare(index).rank));
    }).length;
}
// Whether the king stands in the enemy camp.
export function kingInEnemyCamp(pos, color) {
    const king = kingSquare(pos, color);
    return king !== null && inEnemyCamp(color, king.rank);
}
// 27-point declaration threshold: sente 28, gote 27.
export function enteringKingThreshold(color) {
    return color === "sente" ? 28 : 27;
}
// 27-point entering-king declaration eligibility for one color.
export function canDeclareEnteringKing(pos, color) {
    return (kingInEnemyCamp(pos, color) &&
        piecesInEnemyCamp(pos, color) >= 10 &&
        enteringKingPoints(pos, color) >= enteringKingThreshold(color) &&
        !isInCheck(pos, color));
}
// Shared declaration conditions, points threshold aside.
function declarationRejections(pos, color) {
    const rejections = [];
    if (pos.turn !== color) {
        rejections.push("not-own-turn");
    }
    if (!kingInEnemyCamp(pos, color)) {
        rejections.push("king-not-in-enemy-camp");
    }
    if (piecesInEnemyCamp(pos, color) < 10) {
        rejections.push("fewer-than-10-pieces-in-enemy-camp");
    }
    if (isInCheck(pos, color)) {
        rejections.push("in-check");
    }
    return rejections;
}
// Check a 27-point declaration, listing every failure.
export function checkEnteringKingDeclaration(pos, color) {
    const points = enteringKingPoints(pos, color);
    const threshold = enteringKingThreshold(color);
    const rejections = declarationRejections(pos, color);
    if (points < threshold) {
        rejections.push("insufficient-points");
    }
    return { valid: rejections.length === 0, points, threshold, rejections };
}
// Check an official entering-king declaration (JSA rules art. 9).
// Points count hand plus enemy-camp pieces only. A declaration
// below 500 moves wins at 31+ points and draws at 24-30; any
// unmet condition loses for the declaring side.
export function checkOfficialEnteringKingDeclaration(pos, color, moveCount) {
    const points = enteringKingPoints(pos, color);
    const rejections = declarationRejections(pos, color);
    if (points < 24) {
        rejections.push("insufficient-points");
    }
    if (moveCount !== undefined && moveCount >= 500) {
        rejections.push("move-count-500-or-more");
    }
    const valid = rejections.length === 0;
    const outcome = !valid ? "loss" : points >= 31 ? "win" : "draw";
    return { valid, outcome, points, rejections };
}
// Impasse position: both kings stand in the enemy camp.
export function isImpassePosition(pos) {
    return kingInEnemyCamp(pos, "sente") && kingInEnemyCamp(pos, "gote");
}
// Agreed-impasse points: every own piece, board and hand, king
// excluded; big pieces 5, small pieces 1.
export function impassePoints(pos, color) {
    let points = 0;
    for (const cell of pos.board) {
        if (cell?.color === color && cell.kind !== "K") {
            const base = baseKind(cell.kind);
            points += base === "R" || base === "B" ? 5 : 1;
        }
    }
    for (const [kind, count] of Object.entries(pos.hands[color])) {
        points += (kind === "R" || kind === "B" ? 5 : 1) * (count ?? 0);
    }
    return points;
}
// Adjudicate an agreed impasse: below the threshold loses, both
// at or above it draws (24-point), with the 27-27 organizer
// variant under the 27-point rule.
export function impasseOutcome(pos, options) {
    const points = {
        sente: impassePoints(pos, "sente"),
        gote: impassePoints(pos, "gote") +
            (options?.handicap ? handicapRemovedPoints(options.handicap) : 0),
    };
    if (!isImpassePosition(pos)) {
        return { type: "not-impasse", points };
    }
    const threshold = options?.rule === "27-point" ? 27 : 24;
    const senteBelow = points.sente < threshold;
    const goteBelow = points.gote < threshold;
    if (senteBelow && goteBelow) {
        return { type: "both-below-threshold", points };
    }
    if (senteBelow) {
        return { type: "win", winner: "gote", points };
    }
    if (goteBelow) {
        return { type: "win", winner: "sente", points };
    }
    if (threshold === 27 &&
        points.sente === 27 &&
        points.gote === 27 &&
        options?.equal27 === "gote-win") {
        return { type: "win", winner: "gote", points };
    }
    return { type: "draw", points };
}
