import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    analyzeRecording,
    formatCallDate,
    formatDuration,
    getAiOperators,
    getAiRecordings,
    getAnalysisById,
    scoreClass,
} from "../../../api/aiService";
import CallAnalysisCard from "../../../components/CallAnalysisCard";
import { toast } from "../../../utils/toast";
import styles from "../styles.module.css";
import "./analytics.css";
import "./operators-manage.css";
import "../../../components/ai.css";

const PER_PAGE = 50;
const POLL_MS = 4000;
const POLL_LIMIT_MS = 5 * 60 * 1000;

const STATUSES = [
    { key: "all", label: "Hammasi" },
    { key: "analyzed", label: "Baholangan" },
    { key: "waiting", label: "Tahlil qilinmagan" },
    { key: "failed", label: "Baho qo‘yilmagan" },
];

const DIRECTIONS = { in: "Kiruvchi", out: "Chiquvchi" };

function scoreText(item) {
    if (item.status === "analyzed") return item.total_score ?? "—";
    return item.status === "failed" ? "!" : "—";
}

function summaryText(item) {
    if (item.status === "analyzed") return item.summary || "—";
    if (item.status === "failed") return item.error || "Baho qo‘yilmadi";
    return "Hali tahlil qilinmagan";
}

// 🎧 Har bir yozib olingan qo'ng'iroq va uning to'liq AI tahlili (/admin/ai → birinchi bo'lim)
export default function AiRecordings({ period }) {
    const [status, setStatus] = useState("all");
    const [operatorId, setOperatorId] = useState("");
    const [operators, setOperators] = useState([]);
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [selected, setSelected] = useState(null);      // ro'yxatdagi qator + (kelgach) to'liq tahlil
    const [detail, setDetail] = useState("idle");        // idle | loading | starting | running
    const selectedId = useRef(null);
    selectedId.current = selected?.call_history_id ?? null;

    useEffect(() => {
        getAiOperators("all").then((list) => setOperators(list || []));
    }, []);

    useEffect(() => setPage(1), [period]);

    const load = useCallback(
        () => getAiRecordings({ period, status, operatorId, page, perPage: PER_PAGE }),
        [period, status, operatorId, page]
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

    // Boshqa qo'ng'iroq ochilgan yoki oyna yopilgan bo'lsa kechikkan javob e'tiborsiz qoladi
    const merge = (historyId, full) => {
        if (full && selectedId.current === historyId) setSelected((prev) => ({ ...prev, ...full }));
    };

    const open = async (item) => {
        setSelected(item);
        setDetail("idle");
        if (item.status !== "analyzed") return;
        setDetail("loading");
        const full = await getAnalysisById(item.id);
        if (selectedId.current !== item.call_history_id) return;
        merge(item.call_history_id, full);
        setDetail("idle");
    };

    const close = () => {
        setSelected(null);
        setDetail("idle");
    };

    const analyzeNow = async () => {
        const historyId = selected.call_history_id;
        setDetail("starting");
        const started = await analyzeRecording(historyId);
        if (selectedId.current !== historyId) return;
        if (!started) {
            setDetail("idle");
            return;
        }
        merge(historyId, { ...started, operator: started.operator || selected.operator });
        setDetail("running");
    };

    // Server fonda tahlil qilyapti — tugaguncha holatini so'rab turamiz
    const runningId = detail === "running" ? selected?.id : null;
    const runningStatus = selected?.status;
    useEffect(() => {
        if (!runningId) return undefined;
        if (runningStatus === "analyzed" || runningStatus === "failed") {
            setDetail("idle");
            load().then((res) => res && setData(res));
            return undefined;
        }
        const historyId = selectedId.current;
        const startedAt = Date.now();
        const timer = setInterval(async () => {
            if (Date.now() - startedAt > POLL_LIMIT_MS) {
                setDetail("idle");
                toast.error("Tahlil cho‘zilib ketdi — birozdan keyin qayta oching");
                return;
            }
            const full = await getAnalysisById(runningId);
            if (full?.status === "analyzed" || full?.status === "failed") merge(historyId, full);
        }, POLL_MS);
        return () => clearInterval(timer);
    }, [runningId, runningStatus, load]);

    const choose = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const rows = data?.recordings || [];
    const pages = Math.max(1, Math.ceil((data?.total || 0) / PER_PAGE));

    return (
        <>
            <div className="ai-toolbar">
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
                                    <tr key={item.call_history_id}>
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
                                            <span className="ai-cell-summary">{summaryText(item)}</span>
                                        </td>
                                        <td>
                                            <button className={styles.viewButton} onClick={() => open(item)} type="button">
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
                <div className="op-modal-overlay" onClick={close}>
                    <div
                        className="op-modal op-modal--wide"
                        role="dialog"
                        aria-label="Qo‘ng‘iroq tahlili"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="op-modal__title">🤖 {selected.lead?.name || selected.phone || "Qo‘ng‘iroq"}</h3>
                        {detail === "loading" ? (
                            <p className="analytics-loading">⏳ Yuklanmoqda...</p>
                        ) : selected.status === "analyzed" ? (
                            <CallAnalysisCard
                                key={selected.id}
                                analysis={selected}
                                defaultOpen
                                transcriptOpen
                                onChanged={close}
                            />
                        ) : (
                            <>
                                <p className="ai-note">
                                    {selected.operator || "—"} · {formatCallDate(selected)} · {formatDuration(selected.duration)}
                                </p>
                                <audio className="ai-audio" controls src={selected.audio_url}>
                                    Brauzeringiz audio'ni qo‘llab-quvvatlamaydi
                                </audio>
                                {detail === "starting" || detail === "running" ? (
                                    <p className="ai-note" role="status" style={{ marginTop: 12 }}>
                                        ⏳ AI tinglayapti. Odatda bir daqiqagacha, uzun suhbatda ko‘proq vaqt oladi
                                    </p>
                                ) : (
                                    <>
                                        <p className="ai-note" style={{ margin: "12px 0" }}>{summaryText(selected)}</p>
                                        <button className="ai-btn" onClick={analyzeNow} type="button">
                                            🤖 {selected.status === "failed" ? "Qayta tahlil qilish" : "Hozir tahlil qilish"}
                                        </button>
                                    </>
                                )}
                            </>
                        )}
                        <div className="op-modal__actions">
                            <button className="op-btn-cancel" onClick={close} type="button">
                                Yopish
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
