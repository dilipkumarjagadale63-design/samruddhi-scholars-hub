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

import { OTP_MINUTES, attendanceMessage, serialLabel, totalScore, whatsappLink } from "@/lib/classes";
import { EN } from "@/lib/i18n";
import { translate } from "@/lib/lang";

describe("WhatsApp messages", () => {
  it("absent and present messages use Sir's wording", () => {
    expect(attendanceMessage("Rahul", false)).toBe("Aaj Rahul Tuition la Absent aahe.");
    expect(attendanceMessage("Rahul", true)).toBe("Aaj Rahul Tuition la Present aahe.");
  });

  it("wa.me link goes to the parent's Indian number with the message", () => {
    expect(whatsappLink("9876543210", "Aaj Rahul Tuition la Absent aahe.")).toBe(
      "https://wa.me/919876543210?text=Aaj%20Rahul%20Tuition%20la%20Absent%20aahe.",
    );
  });
});

describe("serial number and total score", () => {
  it("serial numbers look like SAP-001, SAP-002", () => {
    expect(serialLabel(1)).toBe("SAP-001");
    expect(serialLabel(2)).toBe("SAP-002");
    expect(serialLabel(125)).toBe("SAP-125");
  });

  it("total score adds every test, each out of 20", () => {
    expect(
      totalScore([
        { marks: 18, outOf: 20 },
        { marks: 15, outOf: 20 },
        { marks: 17, outOf: 20 },
      ]),
    ).toEqual({ score: 50, max: 60 });
    expect(totalScore([])).toEqual({ score: 0, max: 0 });
  });
});

describe("OTP and language", () => {
  it("OTP works for 10 minutes", () => {
    expect(OTP_MINUTES).toBe(10);
  });

  it("English mode translates, Marathi mode keeps the wording", () => {
    expect(translate("en", "Rahili Fee")).toBe(EN["Rahili Fee"]);
    expect(translate("mr", "Rahili Fee")).toBe("Rahili Fee");
    expect(translate("en", "Kamit kami {n} akshare", { n: 6 })).toBe("At least 6 characters");
  });
});

import { attendanceCallText, callLink, marksCallText } from "@/lib/classes";

describe("calls to parents", () => {
  it("attendance call uses Sir's wording with date and name", () => {
    expect(attendanceCallText("Rahul", "2026-12-11", false)).toBe(
      "Namaskar, Samruddhi Classes madhun bolat ahe, aaj 11 December 2026 divshi Rahul alela nahi, Dhanyavad",
    );
    expect(attendanceCallText("Rahul", "2026-12-11", true)).toBe(
      "Namaskar, Samruddhi Classes madhun bolat ahe, aaj 11 December 2026 divshi Rahul alela ahe, Dhanyavad",
    );
  });

  it("marks call says out-of first, then marks", () => {
    expect(marksCallText("Rahul", "Maths", 18, 25)).toBe(
      "Namaskar, Samruddhi Classes madhun bolat ahe, Rahul la Maths madhe 25 paiki 18 midale ahet, Dhanyavad",
    );
  });

  it("call opens the phone dialer for the parent's number", () => {
    expect(callLink("9876543210")).toBe("tel:+919876543210");
  });

  it("total score adds each test's own out-of", () => {
    expect(totalScore([{ marks: 18, outOf: 25 }, { marks: 40, outOf: 50 }])).toEqual({ score: 58, max: 75 });
  });
});
