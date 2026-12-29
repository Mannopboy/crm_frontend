import { monthValue } from "./months";

export const KPI_STATUS = {
    none: "To'ldirilmagan",
    draft: "Qoralama",
    submitted: "Tekshirishda",
    returned: "Qaytarilgan",
    approved: "Tasdiqlangan",
};

// Hisobot oy tugagach, keyingi oyning boshida topshiriladi: 10-sanagacha o'tgan oy ochiladi
export function defaultKpiMonth(now = new Date()) {
    return monthValue(now.getDate() <= 10 ? new Date(now.getFullYear(), now.getMonth() - 1, 1) : now);
}

export function formatSum(value) {
    if (value === null || value === undefined) return "—";
    return `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;
}

// Input qiymati ("" yoki "12") → son yoki null
export function toCount(value) {
    return value === "" || value === null || value === undefined ? null : Number(value);
}

export function isBlankRow(row) {
    return !row.name.trim() && !row.came_at && row.with_kpi === null && !row.note.trim();
}

// Formaning hamma hisobi o'quvchilar ro'yxatidan chiqadi (backend ham xuddi shunday hisoblaydi)
export function kpiTotals(rows, start, left) {
    const students = rows.filter((row) => !isBlankRow(row));
    const kpi = students.filter((row) => row.with_kpi === true).length;
    const acquainted = students.filter((row) => row.with_kpi === false).length;
    const startCount = toCount(start);
    return {
        enrolled: students.length,
        kpi,
        acquainted,
        unmarked: students.length - kpi - acquainted,
        now: startCount === null ? null : startCount + students.length - (toCount(left) || 0),
    };
}
