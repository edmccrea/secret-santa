import { describe, expect, it } from "vitest";
import { canDraw, drawNames, verifyDraw } from "./draw";
import type { Exclusion } from "./types";

function expectValid(ids: string[], exclusions: Exclusion[], result: Record<string, string> | null) {
  expect(result).not.toBeNull();
  const r = result!;
  expect(Object.keys(r).sort()).toEqual([...ids].sort());
  expect(Object.values(r).sort()).toEqual([...ids].sort());
  for (const [giver, receiver] of Object.entries(r)) {
    expect(receiver).not.toBe(giver);
    expect(exclusions).not.toContainEqual([giver, receiver]);
  }
}

describe("drawNames", () => {
  it("produces a valid derangement with no exclusions", () => {
    const ids = ["a", "b", "c", "d", "e"];
    for (let i = 0; i < 200; i++) expectValid(ids, [], drawNames(ids, []));
  });

  it("respects exclusions", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const exclusions: Exclusion[] = [
      ["a", "b"], ["b", "a"], ["c", "d"], ["d", "c"], ["e", "f"], ["f", "e"],
    ];
    for (let i = 0; i < 200; i++) expectValid(ids, exclusions, drawNames(ids, exclusions));
  });

  it("finds the only valid draw in a tightly constrained group", () => {
    // Only a -> b -> c -> d -> a is allowed.
    const ids = ["a", "b", "c", "d"];
    const exclusions: Exclusion[] = [
      ["a", "c"], ["a", "d"], ["b", "a"], ["b", "d"], ["c", "a"], ["c", "b"], ["d", "b"], ["d", "c"],
    ];
    for (let i = 0; i < 50; i++) {
      expect(drawNames(ids, exclusions)).toEqual({ a: "b", b: "c", c: "d", d: "a" });
    }
  });

  it("returns null when no valid draw exists", () => {
    expect(drawNames(["a", "b"], [["a", "b"]])).toBeNull();
    expect(drawNames(["a", "b", "c"], [["a", "b"], ["a", "c"]])).toBeNull();
    expect(drawNames(["a"], [])).toBeNull();
  });

  it("can produce every valid outcome", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const r = drawNames(["a", "b", "c"], [])!;
      seen.add(["a", "b", "c"].map((id) => r[id]).join());
    }
    expect(seen.size).toBe(2);
  });
});

describe("canDraw", () => {
  it("matches drawNames feasibility", () => {
    expect(canDraw(["a", "b", "c"], [])).toBe(true);
    expect(canDraw(["a", "b", "c"], [["a", "b"], ["a", "c"]])).toBe(false);
    expect(canDraw(["a"], [])).toBe(false);
  });
});

describe("verifyDraw", () => {
  const ids = ["a", "b", "c", "d"];
  const exclusions: Exclusion[] = [["a", "b"]];
  const allOk = (checks: { ok: boolean }[]) => checks.every((c) => c.ok);

  it("passes every real draw", () => {
    for (let i = 0; i < 300; i++) expect(allOk(verifyDraw(ids, exclusions, drawNames(ids, exclusions)!))).toBe(true);
  });

  it("catches someone drawing themselves", () => {
    expect(allOk(verifyDraw(ids, [], { a: "a", b: "c", c: "d", d: "b" }))).toBe(false);
  });

  it("catches someone receiving twice", () => {
    expect(allOk(verifyDraw(ids, [], { a: "b", b: "a", c: "b", d: "c" }))).toBe(false);
  });

  it("catches someone left out", () => {
    expect(allOk(verifyDraw(ids, [], { a: "b", b: "c", c: "a" }))).toBe(false);
  });

  it("catches a broken restriction", () => {
    expect(allOk(verifyDraw(ids, exclusions, { a: "b", b: "c", c: "d", d: "a" }))).toBe(false);
  });
});
