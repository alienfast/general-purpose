/**
 * The client-side ceiling on an Apollo round trip a caller chooses to bound (queries carry no timeout of their own). Several client-side waits read it, a mutation's
 * default timeout and a stalled store reset's error-suppression window (storeResetWindow.ts) among them, so changing it moves all of them; grep its importers first.
 * It must stay finite and positive: `setTimeout` fires an Infinity delay almost immediately.
 */
export const APOLLO_OPERATION_TIMEOUT_MS = 30_000
