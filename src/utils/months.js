// Oy tanlash ro'yxati: backend `?month=YYYY-MM` (Toshkent oyi) qabul qiladi.

export const MONTH_NAMES = [
    "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun",
    "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr",
];

export function monthValue(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(value) {
    const [year, month] = String(value).split("-").map(Number);
    if (!year || !month) return value;
    return `${MONTH_NAMES[month - 1]} ${year}`;
}

// Joriy oydan orqaga `count` ta oy: [{ value: "2026-12", label: "Dekabr 2026" }, ...]
export function monthOptions(count = 12, now = new Date()) {
    return Array.from({ length: count }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const value = monthValue(d);
        return { value, label: monthLabel(value) };
    });
}
