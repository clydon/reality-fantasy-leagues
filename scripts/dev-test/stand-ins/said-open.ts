// Dev-only: the talk's guard left wide open, for check-said-doors.js's second pass. Every line may be read by anybody, whenever: each door that
// was shut must now let its word out, or the check wasn't looking at it.
export * from "../../../src/lib/game/said";
export const mayRead = () => true;
export const heardBy = () => true;
