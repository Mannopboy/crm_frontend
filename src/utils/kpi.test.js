import { defaultKpiMonth, formatSum, kpiTotals } from "./kpi";

const row = (with_kpi, name = "A") => ({ name, came_at: "", with_kpi, note: "" });

describe("kpiTotals", () => {
    it("hamma son ro'yxatdan chiqadi, bo'sh qator sanalmaydi", () => {
        const rows = [...Array(8).fill(row(true)), ...Array(10).fill(row(false)), row(null, "")];
        expect(kpiTotals(rows, "282", "7")).toEqual({ enrolled: 18, kpi: 8, acquainted: 10, unmarked: 0, now: 293 });
    });

    it("oy boshi yozilmagan bo'lsa «hozir» hisoblanmaydi, ketganlar bo'sh bo'lsa 0", () => {
        expect(kpiTotals([row(null)], "", "")).toEqual({ enrolled: 1, kpi: 0, acquainted: 0, unmarked: 1, now: null });
        expect(kpiTotals([row(true)], "0", "").now).toBe(1);
    });
});

it("oyning 10-sanasigacha o'tgan oy ochiladi", () => {
    expect(defaultKpiMonth(new Date(2026, 11, 2))).toBe("2026-11");
    expect(defaultKpiMonth(new Date(2026, 11, 29))).toBe("2026-12");
    expect(defaultKpiMonth(new Date(2027, 0, 5))).toBe("2026-12");
});

it("summa bo'sh joy bilan yoziladi", () => {
    expect(formatSum(1800000)).toBe("1 800 000 so'm");
    expect(formatSum(0)).toBe("0 so'm");
    expect(formatSum(null)).toBe("—");
});
