import React, { useCallback, useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import KpiReport, { KpiStatus } from "../../../components/kpi/KpiReport";
import { approveKpiReport, getKpiList, getKpiRates, getKpiReport, returnKpiReport, saveKpiRate } from "../../../api/kpiService";
import { defaultKpiMonth, formatSum } from "../../../utils/kpi";
import { monthLabel, monthOptions } from "../../../utils/months";
import { toast } from "../../../utils/toast";
import styles from "../styles.module.css";
import "./analytics.css";
import "./operators-manage.css";

const fullName = (user) => `${user.name} ${user.surname || ""}`.trim();

// ⚙️ Filial narxlari: KPI beriladigan bitta o'quvchi uchun
function RatesModal({ onClose }) {
    const [rates, setRates] = useState(null);
    const [saving, setSaving] = useState(null);

    useEffect(() => {
        getKpiRates().then((res) => setRates((res?.rates || []).map((r) => ({
            id: r.branch.id, name: r.branch.name, employee: String(r.employee ?? ""), marketer: String(r.marketer ?? ""),
        }))));
    }, []);

    const edit = (id, field, value) => setRates((list) => list.map((r) => (r.id === id ? { ...r, [field]: value.replace(/\D/g, "") } : r)));

    const save = async (rate) => {
        setSaving(rate.id);
        const res = await saveKpiRate(rate.id, { employee: Number(rate.employee), marketer: Number(rate.marketer) });
        if (res) toast.success(`${rate.name}: narx saqlandi`);
        setSaving(null);
    };

    return (
        <div className="op-modal-overlay" onClick={onClose}>
            <div className="op-modal op-modal--wide" role="dialog" aria-label="KPI narxlari" onClick={(e) => e.stopPropagation()}>
                <h3 className="op-modal__title">Bitta o'quvchi uchun KPI narxi, so'm</h3>
                {!rates ? <p className="analytics-loading">Yuklanmoqda...</p> : rates.length === 0 ? <p className="kpi-empty">Avval «Tizimlar» sahifasida filial qo'shing.</p> : (
                    <table className="kpi-table">
                        <thead><tr><th>Filial</th><th>Xodimga</th><th>Marketologga</th><th aria-label="Amal" /></tr></thead>
                        <tbody>
                            {rates.map((r) => (
                                <tr key={r.id}>
                                    <td>{r.name}</td>
                                    <td><input inputMode="numeric" aria-label={`${r.name}: xodimga`} value={r.employee} onChange={(e) => edit(r.id, "employee", e.target.value)} /></td>
                                    <td><input inputMode="numeric" aria-label={`${r.name}: marketologga`} value={r.marketer} onChange={(e) => edit(r.id, "marketer", e.target.value)} /></td>
                                    <td><button type="button" className="kpi-btn" disabled={saving === r.id || r.employee === "" || r.marketer === ""} onClick={() => save(r)}>Saqlash</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                <p className="kpi-note">Tasdiqlangan hisobotlar eski narxda qoladi.</p>
                <div className="op-modal__actions"><button type="button" className="op-btn-cancel" onClick={onClose}>Yopish</button></div>
            </div>
        </div>
    );
}

// 🔍 Bitta operator hisoboti: ko'rish, tasdiqlash, izoh bilan qaytarish
function ReportModal({ month, user, onClose, onChanged }) {
    const [data, setData] = useState(null);
    const [comment, setComment] = useState(null);       // null — qaytarish oynasi yopiq
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        getKpiReport(month, user.id).then((res) => (res ? setData(res) : onClose()));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month, user.id]);

    const act = async (request, message) => {
        setBusy(true);
        const res = await request();
        setBusy(false);
        if (!res) return;
        setData(res);
        setComment(null);
        toast.success(message);
        onChanged();
    };

    const status = data?.report.status;
    return (
        <div className="op-modal-overlay" onClick={onClose}>
            <div className="op-modal kpi-modal" role="dialog" aria-label="KPI hisoboti" onClick={(e) => e.stopPropagation()}>
                <h3 className="op-modal__title">{fullName(user)}{data?.branch ? `, ${data.branch.name}` : ""} · {monthLabel(month)} {data && <KpiStatus status={status} />}</h3>
                {!data ? <p className="analytics-loading">Yuklanmoqda...</p> : (
                    <>
                        <KpiReport key={status} data={data} />
                        {comment !== null && (
                            <label className="kpi-return">Nimani to'g'irlash kerak?
                                <textarea autoFocus rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
                            </label>
                        )}
                        <div className="op-modal__actions">
                            <button type="button" className="op-btn-cancel" onClick={onClose}>Yopish</button>
                            {(status === "submitted" || status === "approved") && (comment === null
                                ? <button type="button" className="op-btn-cancel" disabled={busy} onClick={() => setComment("")}>Qaytarish</button>
                                : <button type="button" className="op-btn-save" disabled={busy || !comment.trim()} onClick={() => act(() => returnKpiReport(data.report.id, comment.trim()), "Operatorga qaytarildi")}>Operatorga qaytarish</button>)}
                            {status === "submitted" && comment === null && (
                                <button type="button" className="op-btn-save" disabled={busy} onClick={() => act(() => approveKpiReport(data.report.id), "Hisobot tasdiqlandi")}>Tasdiqlash</button>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

// 💰 Admin — hamma operatorlarning oylik KPI hisobotlari
export default function KpiReports() {
    const [month, setMonth] = useState(defaultKpiMonth);
    const [branch, setBranch] = useState("");
    const [data, setData] = useState(null);
    const [open, setOpen] = useState(null);
    const [ratesOpen, setRatesOpen] = useState(false);

    const load = useCallback(() => getKpiList(month), [month]);
    const reload = async () => setData(await load());

    useEffect(() => {
        let cancelled = false;
        setData(null);
        load().then((res) => { if (!cancelled) setData(res || { rows: [] }); });
        return () => { cancelled = true; };
    }, [load]);

    const all = data?.rows || [];
    const branches = [...new Map(all.filter((r) => r.branch).map((r) => [r.branch.id, r.branch.name]))];
    const rows = branch ? all.filter((r) => String(r.branch?.id) === branch) : all;
    const sum = (pick) => rows.reduce((total, r) => total + (pick(r.report) || 0), 0);
    const approved = (key) => sum((r) => (r.status === "approved" ? r.amounts[key] : 0));
    const waiting = rows.filter((r) => r.report.status === "submitted").length;

    return (
        <div className={styles.container}>
            <div className="analytics-toolbar">
                <div>
                    <h1 className={styles.title}>KPI hisobotlari</h1>
                    <p className={styles.subtitle}>{waiting ? `${waiting} ta hisobot tekshirishni kutyapti` : "Operatorlarning oylik hisobotlari"}</p>
                </div>
                <div className="analytics-toolbar__actions">
                    <select className="analytics-select" aria-label="Oy" value={month} onChange={(e) => setMonth(e.target.value)}>
                        {monthOptions(12).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select className="analytics-select" aria-label="Filial" value={branch} onChange={(e) => setBranch(e.target.value)}>
                        <option value="">Hamma filiallar</option>
                        {branches.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                    <button type="button" className="kpi-btn" onClick={() => setRatesOpen(true)}><Settings2 size={16} /> Narxlar</button>
                </div>
            </div>

            <div className="funnel-summary kpi-summary">
                <div className="funnel-pill"><span>O'qishga yozildi</span>{sum((r) => r.totals.enrolled)}</div>
                <div className="funnel-pill"><span>KPI beriladi</span>{sum((r) => r.totals.kpi)}</div>
                <div className="funnel-pill"><span>Xodimlarga (tasdiqlangan)</span>{formatSum(approved("employee"))}</div>
                <div className="funnel-pill"><span>Marketologlarga (tasdiqlangan)</span>{formatSum(approved("marketer"))}</div>
            </div>

            <div className={styles.tableCard}>
                <div className={`${styles.tableContent} kpi-list-wrap`}>
                    {!data ? <p className="analytics-loading">Yuklanmoqda...</p> : (
                        <table className={`${styles.table} kpi-list`}>
                            <thead>
                                <tr><th>Operator</th><th>Filial</th><th>Holat</th><th>KPI / yozildi</th><th>Xodimga</th><th>Marketologga</th><th aria-label="Amal" /></tr>
                            </thead>
                            <tbody>
                                {rows.map(({ user, branch: b, report }) => (
                                    <tr key={user.id}>
                                        <td className={styles.managerName}>{fullName(user)}</td>
                                        <td>{b ? b.name : "Biriktirilmagan"}</td>
                                        <td><KpiStatus status={report.status} /></td>
                                        <td>{report.id ? <><b>{report.totals.kpi}</b> / {report.totals.enrolled}</> : "—"}</td>
                                        <td>{!report.id ? "—" : report.amounts.employee === null ? "Narx yo'q" : formatSum(report.amounts.employee)}</td>
                                        <td>{!report.id ? "—" : report.amounts.marketer === null ? "Narx yo'q" : formatSum(report.amounts.marketer)}</td>
                                        <td>{report.id && <button className={styles.viewButton} onClick={() => setOpen(user)}>Ko'rish</button>}</td>
                                    </tr>
                                ))}
                                {rows.length === 0 && <tr><td colSpan="7" className={styles.emptyText}>Operator topilmadi</td></tr>}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {open && <ReportModal month={month} user={open} onClose={() => setOpen(null)} onChanged={reload} />}
            {ratesOpen && <RatesModal onClose={() => { setRatesOpen(false); reload(); }} />}
        </div>
    );
}
