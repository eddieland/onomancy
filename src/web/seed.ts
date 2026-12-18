/**
 * The one clock read in the client. A farm with no seed in its URL draws one
 * here, once. The session then records it, so every later state is a replay.
 */
export function drawSeed(): number {
    return Date.now() >>> 0
}
