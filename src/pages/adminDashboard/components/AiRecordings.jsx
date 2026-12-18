import React, { useCallback, useEffect, useState } from "react";
import {
    formatCallDate,
    formatDuration,
    getAiOperators,
    getAiRecordings,
    recordingKey,
    scoreClass,
} from "../../../api/aiService";
import RecordingModal, { recordingSummary } from "./RecordingModal";
import styles from "../styles.module.css";
import "./analytics.css";
import "../../../components/ai.css";

const PER_PAGE = 50;

const STATUSES = [
    { key: "all", label: "Hammasi" },
    { key: "analyzed", label: "Baholangan" },
    { key: "waiting", label: "Tahlil qilinmagan" },
    { key: "failed", label: "Baho qo‘yilmagan" },
];

const DIRECTIONS = { in: "Kiruvchi", out: "Chiquvchi" };

const SOURCES = [
    { key: "ats", label: "📞 ATS" },
    { key: "phone", label: "📱 Telefon" },
];

function scoreText(item) {
    if (item.status === "analyzed") return item.total_score ?? "—";
    return item.status === "failed" ? "!" : "—";
}

// 🎧 Har bir yozib olingan qo'ng'iroq va uning to'liq AI tahlili (/admin/ai → birinchi bo'lim)
export default function AiRecordings({ period }) {
    const [source, setSource] = useState("ats");
    const [status, setStatus] = useState("all");
    const [operatorId, setOperatorId] = useState("");
    const [operators, setOperators] = useState([]);
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [selected, setSelected] = useState(null);

    useEffect(() => {
        getAiOperators("all").then((list) => setOperators(list || []));
    }, []);

    useEffect(() => setPage(1), [period]);

    const load = useCallback(
        () => getAiRecordings({ period, status, operatorId, page, perPage: PER_PAGE, source }),
        [period, status, operatorId, page, source]
    );

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        load().then((res) => {
            if (cancelled) return;
            setData(res);
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [load]);

    const choose = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const rows = data?.recordings || [];
    const pages = Math.max(1, Math.ceil((data?.total || 0) / PER_PAGE));

    return (
        <>
            <div className="ai-toolbar">
                {SOURCES.map((s) => (
                    <button
                        key={s.key}
                        type="button"
                        aria-pressed={source === s.key}
                        className={`ai-tab ${source === s.key ? "is-active" : ""}`}
                        onClick={() => choose(setSource)(s.key)}
                    >
                        {s.label}
                    </button>
                ))}
                <span className="ai-toolbar__sep" aria-hidden="true" />
                {STATUSES.map((s) => (
                    <button
                        key={s.key}
                        type="button"
                        className={`ai-tab ${status === s.key ? "is-active" : ""}`}
                        onClick={() => choose(setStatus)(s.key)}
                    >
                        {s.label} {data?.counts?.[s.key] ?? ""}
                    </button>
                ))}
                <select
                    className="ai-select"
                    aria-label="Operator"
                    value={operatorId}
                    onChange={(e) => choose(setOperatorId)(e.target.value)}
                >
                    <option value="">Barcha operatorlar</option>
                    {operators.map((op) => (
                        <option key={op.id} value={op.id}>
                            {op.name}
                        </option>
                    ))}
                </select>
            </div>

            <div className={styles.tableCard}>
                <div className={styles.tableContent}>
                    {loading ? (
                        <p className="analytics-loading">⏳ Yuklanmoqda...</p>
                    ) : !data ? (
                        <p className="analytics-empty">⚠️ Ro‘yxatni yuklab bo‘lmadi. Sahifani yangilab ko‘ring</p>
                    ) : rows.length === 0 ? (
                        <p className="analytics-empty">Tanlangan davr va filtrda yozib olingan qo‘ng‘iroq yo‘q</p>
                    ) : (
                        <div style={{ overflowX: "auto" }}>
                            <table className={styles.table}>
                                <thead>
                                <tr>
                                    <th>Ball</th>
                                    <th>Operator</th>
                                    <th>Mijoz</th>
                                    <th>Sana</th>
                                    <th>Davomiyligi</th>
                                    <th>Qisqacha</th>
                                    <th>Amal</th>
                                </tr>
                                </thead>
                                <tbody>
                                {rows.map((item) => (
                                    <tr key={recordingKey(item)}>
                                        <td>
                                            <span
                                                className={`ai-score ${scoreClass(
                                                    item.status === "analyzed" ? item.total_score : null
                                                )}`}
                                            >
                                                {scoreText(item)}
                                            </span>
                                        </td>
                                        <td>{item.operator || "—"}</td>
                                        <td>
                                            {item.lead?.name || "Lid topilmadi"}
                                            <span className="ai-cell-sub">{item.phone || "—"}</span>
                                        </td>
                                        <td>
                                            {formatCallDate(item)}
                                            <span className="ai-cell-sub">{DIRECTIONS[item.direction] || ""}</span>
                                        </td>
                                        <td>
                                            {formatDuration(item.duration)}
                                            {item.short && <span className="ai-tag ai-short">qisqa</span>}
                                        </td>
                                        <td>
                                            <span className="ai-cell-summary">{recordingSummary(item)}</span>
                                        </td>
                                        <td>
                                            <button className={styles.viewButton} onClick={() => setSelected(item)} type="button">
                                                Batafsil
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {!loading && pages > 1 && (
                        <div className="ai-pager">
                            <button className="ai-btn" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                                ← Oldingi
                            </button>
                            <span>
                                {page} / {pages} · jami {data.total} ta
                            </span>
                            <button className="ai-btn" type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                                Keyingi →
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {selected && (
                <RecordingModal
                    key={recordingKey(selected)}
                    recording={selected}
                    onClose={() => setSelected(null)}
                    onAnalyzed={() => load().then((res) => res && setData(res))}
                />
            )}
        </>
    );
}
