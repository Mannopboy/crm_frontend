import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatSum, isBlankRow, KPI_STATUS, kpiTotals, toCount } from "../../utils/kpi";
import "./kpi.css";

let seq = 0;
const newRow = (row = {}) => ({
    key: ++seq, name: row.name || "", came_at: row.came_at || "", with_kpi: row.with_kpi ?? null, note: row.note || "", lead_id: row.lead_id ?? null,
});

export function KpiStatus({ status }) {
    return <span className={`kpi-status kpi-status--${status || "none"}`}>{KPI_STATUS[status || "none"]}</span>;
}

function Suggest({ value, current, label, onUse }) {
    if (value === null || value === undefined) return null;
    // Qiymat qo'yilgach ham joyi saqlanadi — sahifa sakramasin
    if (String(value) === String(current)) return <span className="kpi-hint">{label}: {value}</span>;
    return <button type="button" className="kpi-suggest" onClick={() => onUse(String(value))}>{label}: {value}</button>;
}

function Count({ label, value, onChange, editable, children }) {
    return (
        <label className="kpi-count">
            <span className="kpi-count__label">{label}</span>
            {editable
                ? <input type="number" min="0" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />
                : <b>{value === "" ? "—" : value}</b>}
            {children}
        </label>
    );
}

function Auto({ label, value, strong }) {
    return (
        <div className={`kpi-count kpi-count--auto ${strong ? "kpi-count--strong" : ""}`}>
            <span className="kpi-count__label">{label}</span>
            <b>{value ?? "—"}</b>
        </div>
    );
}

function Money({ title, count, rate, status }) {
    const amount = rate === null || rate === undefined ? null : rate * count;
    return (
        <div className="kpi-money" role="group" aria-label={title}>
            <span className="kpi-money__title">{title}</span>
            <b className="kpi-money__sum">{formatSum(amount)}</b>
            <span className="kpi-money__how">
                {amount === null ? "Filial narxi hali kiritilmagan" : `${count} ta × ${formatSum(rate)}`}
                {status === "approved" ? " · tasdiqlangan" : ""}
            </span>
        </div>
    );
}

// 📄 Oylik KPI hisoboti (qog'oz formaning o'rniga). Operator to'ldiradi (`editable`), admin faqat o'qiydi.
// `data` — GET /kpi/report javobi. Boshqa hisobot ochilganda `key` bilan qayta yaratiladi.
export default function KpiReport({ data, onSave, onSubmit, onDirty, busy = false }) {
    const { report, editable, month, crm, previous_now: previousNow } = data;
    const [requests, setRequests] = useState(String(report.requests_count ?? ""));
    const [start, setStart] = useState(String(report.start_count ?? ""));
    const [left, setLeft] = useState(String(report.left_count ?? ""));
    const [rows, setRows] = useState(() => report.students.map(newRow));

    const totals = useMemo(() => kpiTotals(rows, start, left), [rows, start, left]);
    const pending = (crm?.contracts || []).filter((c) => !rows.some((row) => row.lead_id === c.lead_id));

    const change = (setter) => (value) => {
        setter(value);
        onDirty?.();
    };
    const setAllRows = change(setRows);
    const patch = (key, values) => setAllRows((list) => list.map((row) => (row.key === key ? { ...row, ...values } : row)));

    const payload = () => ({
        month,
        requests_count: toCount(requests),
        start_count: toCount(start),
        left_count: toCount(left),
        students: rows.filter((row) => !isBlankRow(row)).map(({ key, ...row }) => ({ ...row, came_at: row.came_at || null })),
    });

    const [year, number] = month.split("-").map(Number);
    const lastDay = `${month}-${new Date(year, number, 0).getDate()}`;

    return (
        <div className="kpi">
            {report.status === "returned" && report.admin_comment && (
                <p className="kpi-alert" role="alert"><b>Admin qaytardi:</b> {report.admin_comment}</p>
            )}

            <section className="kpi-card">
                <h2>Bu oy</h2>
                <div className="kpi-counts">
                    <Count label="Murojaat qilganlar" value={requests} onChange={change(setRequests)} editable={editable}>
                        {editable && <Suggest label="CRM'da" value={crm?.requests} current={requests} onUse={change(setRequests)} />}
                    </Count>
                    <Auto label="O'qishga yozildi" value={totals.enrolled} />
                    <Auto label="Tanish-bilish (KPI siz)" value={totals.acquainted} />
                    <Auto label="KPI beriladi" value={totals.kpi} strong />
                </div>
                <h3>Filialdagi o'quvchilar</h3>
                <div className="kpi-counts">
                    <Count label="Oy boshida" value={start} onChange={change(setStart)} editable={editable}>
                        {editable && <Suggest label="O'tgan oy oxirida" value={previousNow} current={start} onUse={change(setStart)} />}
                    </Count>
                    <Auto label="Keldi" value={totals.enrolled} />
                    <Count label="Ketdi" value={left} onChange={change(setLeft)} editable={editable} />
                    <Auto label="Hozir" value={totals.now} strong />
                </div>
            </section>

            <section className="kpi-card">
                <div className="kpi-card__head">
                    <h2>Yozilgan o'quvchilar ({totals.enrolled})</h2>
                    {editable && pending.length > 0 && (
                        <button type="button" className="kpi-btn" onClick={() => setAllRows((list) => [...list.filter((r) => !isBlankRow(r)), ...pending.map(newRow)])}>
                            CRM shartnomalaridan qo'shish ({pending.length})
                        </button>
                    )}
                </div>
                {rows.length === 0 && <p className="kpi-empty">{editable ? "Hali o'quvchi yozilmagan." : "O'quvchilar yozilmagan."}</p>}
                {rows.length > 0 && (
                    <div className="kpi-table-wrap">
                        <table className={`kpi-table ${editable ? "kpi-table--edit" : ""}`}>
                            <thead>
                                <tr><th>№</th><th>Ism-familiya</th><th>Kelgan sana</th><th>KPI</th><th>Izoh</th>{editable && <th aria-label="Amal" />}</tr>
                            </thead>
                            <tbody>
                                {rows.map((row, i) => (
                                    <tr key={row.key} className={row.with_kpi === null && !isBlankRow(row) ? "kpi-row--unmarked" : ""}>
                                        <td>{i + 1}</td>
                                        {editable ? (
                                            <>
                                                <td><input aria-label={`${i + 1}-o'quvchi ismi`} placeholder="Ism-familiya" value={row.name} maxLength={120} onChange={(e) => patch(row.key, { name: e.target.value })} /></td>
                                                <td><input type="date" aria-label={`${i + 1}-o'quvchi kelgan sana`} min={`${month}-01`} max={lastDay} value={row.came_at} onChange={(e) => patch(row.key, { came_at: e.target.value })} /></td>
                                                <td>
                                                    <div className="kpi-mark" role="radiogroup" aria-label={`${i + 1}-o'quvchi KPI`}>
                                                        {[[true, "KPI bilan"], [false, "KPI siz"]].map(([value, label]) => (
                                                            <button key={label} type="button" role="radio" aria-checked={row.with_kpi === value}
                                                                className={row.with_kpi === value ? `is-on is-${value ? "kpi" : "free"}` : ""}
                                                                onClick={() => patch(row.key, { with_kpi: value })}>{label}</button>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td><input aria-label={`${i + 1}-o'quvchi izohi`} placeholder="Izoh" value={row.note} maxLength={200} onChange={(e) => patch(row.key, { note: e.target.value })} /></td>
                                                <td>
                                                    <button type="button" className="kpi-del" aria-label={`${row.name || `${i + 1}-qator`}ni o'chirish`}
                                                        onClick={() => setAllRows((list) => list.filter((r) => r.key !== row.key))}><Trash2 size={16} /></button>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td>{row.name}</td>
                                                <td>{row.came_at ? row.came_at.split("-").reverse().join(".") : "—"}</td>
                                                <td>{row.with_kpi === null ? "Belgilanmagan" : <span className={`kpi-tag kpi-tag--${row.with_kpi ? "kpi" : "free"}`}>{row.with_kpi ? "KPI bilan" : "KPI siz"}</span>}</td>
                                                <td>{row.note || "—"}</td>
                                            </>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {editable && (
                    <button type="button" className="kpi-btn" onClick={() => setAllRows((list) => [...list, newRow()])}><Plus size={16} /> O'quvchi qo'shish</button>
                )}
            </section>

            <section className="kpi-moneys">
                <Money title={editable ? "Mening KPI" : "Xodim KPI"} count={totals.kpi} rate={report.rates.employee} status={report.status} />
                <Money title="Marketolog KPI" count={totals.kpi} rate={report.rates.marketer} status={report.status} />
            </section>

            {editable && (
                <div className="kpi-actions">
                    <span className="kpi-actions__hint">
                        {requests === "" ? "Yuborish uchun murojaatlar sonini yozing"
                            : totals.unmarked > 0 ? `${totals.unmarked} ta o'quvchida KPI belgilanmagan`
                                : "Yuborgandan keyin admin tekshiradi, o'zgartirib bo'lmaydi"}
                    </span>
                    <button type="button" className="kpi-btn" disabled={busy} onClick={() => onSave(payload())}>Saqlash</button>
                    <button type="button" className="kpi-btn kpi-btn--main" disabled={busy || totals.unmarked > 0 || requests === ""} onClick={() => onSubmit(payload())}>
                        Tekshirishga yuborish
                    </button>
                </div>
            )}
        </div>
    );
}
