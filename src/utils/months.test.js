import { monthLabel, monthOptions, monthValue } from "./months";

describe("months", () => {
    it("joriy oydan orqaga 12 ta oy, yil chegarasidan o'tadi", () => {
        const opts = monthOptions(12, new Date(2026, 1, 15)); // 2026-02
        expect(opts).toHaveLength(12);
        expect(opts[0]).toEqual({ value: "2026-02", label: "Fevral 2026" });
        expect(opts[1]).toEqual({ value: "2026-01", label: "Yanvar 2026" });
        expect(opts[2]).toEqual({ value: "2025-12", label: "Dekabr 2025" });
    });

    it("qiymat va nom", () => {
        expect(monthValue(new Date(2026, 10, 30))).toBe("2026-11");
        expect(monthLabel("2026-05")).toBe("May 2026");
        expect(monthLabel("noto'g'ri")).toBe("noto'g'ri");
    });
});
