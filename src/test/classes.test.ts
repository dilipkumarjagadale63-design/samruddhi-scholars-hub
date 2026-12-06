import { describe, expect, it } from "vitest";
import { TAPPE, TOTAL_FEE, attendancePercent, feeSummary } from "@/lib/classes";

describe("fee rules", () => {
  it("total fee is 20000 = 5 tappe x 4000", () => {
    expect(TAPPE).toHaveLength(5);
    expect(TAPPE.every((t) => t.amount === 4000)).toBe(true);
    expect(TOTAL_FEE).toBe(20000);
  });

  it("paid till Tappa 4 leaves 4000 pending", () => {
    expect(feeSummary([1, 2, 3, 4])).toMatchObject({ paid: 16000, remaining: 4000 });
  });

  it("paid till Tappa 3 leaves 8000 pending", () => {
    expect(feeSummary([1, 2, 3])).toMatchObject({ paid: 12000, remaining: 8000 });
  });

  it("paid till Tappa 2 leaves 12000 pending", () => {
    expect(feeSummary([1, 2])).toMatchObject({ paid: 8000, remaining: 12000 });
  });

  it("nothing paid leaves the full 20000, all paid leaves 0", () => {
    expect(feeSummary([]).remaining).toBe(20000);
    expect(feeSummary([1, 2, 3, 4, 5]).remaining).toBe(0);
  });
});

describe("attendance rules", () => {
  it("88 present out of 100 days is 88%", () => {
    expect(attendancePercent(88, 12)).toBe(88);
  });

  it("no marked days is 0%", () => {
    expect(attendancePercent(0, 0)).toBe(0);
  });
});
