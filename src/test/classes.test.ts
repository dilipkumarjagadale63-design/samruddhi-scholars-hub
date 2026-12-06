import { describe, expect, it } from "vitest";
import {
  DEACTIVATED_MESSAGE,
  LOCK_MINUTES,
  MAX_LOGIN_FAILS,
  PAYMENT_MODES,
  TAPPE,
  TOTAL_FEE,
  attendancePercent,
  balanceAfterPaying,
  feeSummary,
  rankEntries,
} from "@/lib/classes";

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

describe("leaderboard ranking", () => {
  it("sorts high to low and gives equal marks the same rank", () => {
    const ranked = rankEntries([{ marks: 12 }, { marks: 18 }, { marks: 15 }, { marks: 15 }]);
    expect(ranked.map((r) => r.marks)).toEqual([18, 15, 15, 12]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });
});

describe("login and receipt rules", () => {
  it("5 wrong passwords lock the account for 15 minutes", () => {
    expect(MAX_LOGIN_FAILS).toBe(5);
    expect(LOCK_MINUTES).toBe(15);
  });

  it("deactivated students see the fixed message", () => {
    expect(DEACTIVATED_MESSAGE).toBe("Tumche Account Band Ahe, Sir na Sampark Kara");
  });

  it("receipt balance after paying Tappa 3 on top of 1 and 2 is 8000", () => {
    expect(balanceAfterPaying([1, 2], 3)).toBe(8000);
    expect(balanceAfterPaying([], 1)).toBe(16000);
  });

  it("payment modes are Cash and UPI", () => {
    expect([...PAYMENT_MODES]).toEqual(["Cash", "UPI"]);
  });
});
