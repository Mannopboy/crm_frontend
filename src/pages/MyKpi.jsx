import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import KpiReport, { KpiStatus } from "../components/kpi/KpiReport";
import { getKpiReport, saveKpiReport, submitKpiReport } from "../api/kpiService";
import { defaultKpiMonth } from "../utils/kpi";
import { monthOptions } from "../utils/months";
import { toast } from "../utils/toast";
import "./Dashboard.css";

const LEAVE = "Saqlanmagan o'zgarishlar bor. Baribir chiqasizmi?";

// 💰 Operatorning o'z oylik KPI hisoboti — /kpi
export default function MyKpi() {
    const navigate = useNavigate();
    const [month, setMonth] = useState(defaultKpiMonth);
    const [data, setData] = useState(null);
    const [version, setVersion] = useState(0);      // saqlangach forma server javobi bilan qayta chiziladi
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const dirty = useRef(false);

    const show = useCallback((res) => {
        dirty.current = false;
        setData(res);
        setVersion((v) => v + 1);
    }, []);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        getKpiReport(month).then((res) => {
            if (cancelled) return;
            show(res);
            setLoading(false);
        });
        return () => { cancelled = true; };
    }, [month, show]);

    useEffect(() => {
        const warn = (e) => {
            if (dirty.current) e.preventDefault();
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, []);

    const canLeave = () => !dirty.current || window.confirm(LEAVE);

    const save = async (payload) => {
        setBusy(true);
        const res = await saveKpiReport(payload);
        if (res) {
            show(res);
            toast.success("Hisobot saqlandi");
        }
        setBusy(false);
    };

    const submit = async (payload) => {
        if (!window.confirm("Hisobot adminga yuborilsinmi? Yuborgandan keyin o'zgartirib bo'lmaydi.")) return;
        setBusy(true);
        const saved = await saveKpiReport(payload);
        if (saved) {
            const res = await submitKpiReport(saved.report.id);
            show(res || saved);
            if (res) toast.success("Hisobot tekshirishga yuborildi");
        }
        setBusy(false);
    };

    return (
        <div className="kpi-page">
            <button className="contract-btn" onClick={() => canLeave() && navigate("/dashboard")}>← Panelga qaytish</button>
            <div className="kpi-head">
                <div>
                    <h1>Oylik KPI hisobotim</h1>
                    <p>{data?.branch ? data.branch.name : "Filial biriktirilmagan"} {data && <KpiStatus status={data.report.status} />}</p>
                </div>
                <select aria-label="Oy" value={month} onChange={(e) => canLeave() && setMonth(e.target.value)}>
                    {monthOptions(12).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>
            {loading ? <p className="kpi-empty">Yuklanmoqda...</p>
                : !data ? <p className="kpi-empty">Hisobot ochilmadi. Sahifani yangilang.</p>
                    : !data.branch ? <p className="kpi-alert">Sizga filial biriktirilmagan, shuning uchun hisobot to'ldirib bo'lmaydi. Adminga ayting.</p>
                        : <KpiReport key={version} data={data} busy={busy} onSave={save} onSubmit={submit} onDirty={() => { dirty.current = true; }} />}
        </div>
    );
}
