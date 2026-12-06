import { describe, it, expect } from "vitest";
import { signSessionToken, verifySessionTokenEdge } from "@/lib/sessionTokenEdge";

const SECRET = "x".repeat(32); // >= 32 chars, like AUTH_SECRET
const USER_ID = "u" + "1".repeat(23); // cuid-like

describe("sessionTokenEdge (middleware token verification)", () => {
  it("accepts a freshly issued 4-part token", async () => {
    const token = await signSessionToken(USER_ID, 0, SECRET);
    const parsed = await verifySessionTokenEdge(token, SECRET);
    expect(parsed).not.toBeNull();
    expect(parsed?.userId).toBe(USER_ID);
    expect(parsed?.sessionVersion).toBe(0);
  });

  it("accepts a token with a positive sessionVersion", async () => {
    const token = await signSessionToken(USER_ID, 3, SECRET, Date.now() - 1000);
    const parsed = await verifySessionTokenEdge(token, SECRET);
    expect(parsed?.sessionVersion).toBe(3);
  });

  it("rejects a tampered signature", async () => {
    const token = await signSessionToken(USER_ID, 0, SECRET);
    const parts = token.split(".");
    parts[3] = "0".repeat(64);
    const parsed = await verifySessionTokenEdge(parts.join("."), SECRET);
    expect(parsed).toBeNull();
  });

  it("rejects a tampered payload (userId changed after signing)", async () => {
    const token = await signSessionToken(USER_ID, 0, SECRET);
    const parts = token.split(".");
    parts[0] = "attacker-user-id";
    const parsed = await verifySessionTokenEdge(parts.join("."), SECRET);
    expect(parsed).toBeNull();
  });

  it("rejects the old 3-part token format", async () => {
    const old = `${USER_ID}.0.${Date.now()}`; // legacy userId.version.timestamp
    const parsed = await verifySessionTokenEdge(old, SECRET);
    expect(parsed).toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await signSessionToken(USER_ID, 0, "y".repeat(32));
    const parsed = await verifySessionTokenEdge(token, SECRET);
    expect(parsed).toBeNull();
  });

  it("rejects an expired token (older than TTL)", async () => {
    const token = await signSessionToken(
      USER_ID,
      0,
      SECRET,
      Date.now() - 31 * 24 * 3600 * 1000
    );
    const parsed = await verifySessionTokenEdge(token, SECRET);
    expect(parsed).toBeNull();
  });

  it("rejects a token from the future", async () => {
    const token = await signSessionToken(USER_ID, 0, SECRET, Date.now() + 3600_000);
    const parsed = await verifySessionTokenEdge(token, SECRET);
    expect(parsed).toBeNull();
  });

  it("rejects malformed tokens", async () => {
    expect(await verifySessionTokenEdge(undefined, SECRET)).toBeNull();
    expect(await verifySessionTokenEdge("", SECRET)).toBeNull();
    expect(await verifySessionTokenEdge("garbage", SECRET)).toBeNull();
    expect(await verifySessionTokenEdge("a.b.c.d.e", SECRET)).toBeNull();
    expect(await verifySessionTokenEdge("..", SECRET)).toBeNull();
  });

  it("rejects a negative or non-integer sessionVersion", async () => {
    const token = await signSessionToken(USER_ID, 0, SECRET);
    const bad = token.replace(/^([^.]+)\.0\./, "$1.-1.");
    expect(await verifySessionTokenEdge(bad, SECRET)).toBeNull();
    const bad2 = token.replace(/^([^.]+)\.0\./, "$1.1.5.");
    expect(await verifySessionTokenEdge(bad2, SECRET)).toBeNull();
  });

  it("rejects an empty secret (defense in depth)", async () => {
    const token = await signSessionToken(USER_ID, 0, SECRET);
    expect(await verifySessionTokenEdge(token, "")).toBeNull();
  });
});
