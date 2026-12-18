import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { getUserCallLeads } from "../../../api/leadService";
import { recordingKey, scoreClass } from "../../../api/aiService";
import MonthSelect from "./MonthSelect";
import RecordingModal from "./RecordingModal";
import styles from "./calls.module.css";

// Maxsus bo'limlar (voronka bosqichlaridan tashqari)
const NOT_CALLED = "__not_called";
const NO_COMMENT = "__no_comment";

// ISO sanani "25.07.2026, 14:32" ko'rinishida formatlaymiz (backenddan kelsa)
const fmtDate = (value) => {
    if (!value) return null;
    const d = new Date(value);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleString("uz-UZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

function matches(lead, section) {
    if (!section) return true;
    if (section === NOT_CALLED) return (lead.calls?.length || 0) === 0;
    if (section === NO_COMMENT) return !lead.last_comment;
    return lead.stage === section;
}

// Audio ostidagi tugma: AI bali (yoki holati) — bosilsa to'liq tahlil ochiladi
function AiButton({ recording, onClick }) {
    const scored = recording.status === "analyzed";
    const label = scored
        ? "AI tahlili"
        : recording.status === "failed" ? "AI baho qo‘ya olmadi" : "AI tahlil qilinmagan";
    return (
        <button type="button" className={styles.aiButton} onClick={onClick}>
            {scored ? (
                <span className={`ai-score ${styles.aiScore} ${scoreClass(recording.total_score)}`}>
                    {recording.total_score ?? "—"}
                </span>
            ) : "🤖"}
            {label}
            {recording.short && <span className="ai-tag">qisqa</span>}
        </button>
    );
}

export default function UserCallsPage() {
    const { userId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const operatorName = location.state?.name; // ManagersTable / Calls dan kelgan ism

    const [month, setMonth] = useState(location.state?.month || "");
    const [section, setSection] = useState("");
    const [data, setData] = useState({ leads: [], stages: [], summary: null });
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState(null);      // AI tahlili ochilgan audio

    useEffect(() => {
        let cancelled = false;
        async function loadData() {
            setLoading(true);
            const res = await getUserCallLeads(userId, month);
            if (!cancelled) {
                setData({
                    leads: Array.isArray(res?.leads) ? res.leads : [],
                    stages: res?.stages || [],
                    summary: res?.summary || null,
                });
                setLoading(false);
            }
        }

        loadData();
        return () => { cancelled = true; };
    }, [userId, month]);

    // Audio shu oynada tahlil qilindi — sahifani qayta yuklamasdan ballni yangilaymiz
    const handleAnalyzed = (key, full) => {
        const update = (call) => (call.recording && recordingKey(call.recording) === key
            ? { ...call, recording: { ...call.recording, ...full, operator: full.operator || call.recording.operator } }
            : call);
        setData((prev) => ({
            ...prev,
            leads: prev.leads.map((lead) => ({ ...lead, calls: (lead.calls || []).map(update) })),
        }));
    };

    const { leads, stages, summary } = data;
    const visible = useMemo(() => leads.filter((l) => matches(l, section)), [leads, section]);

    // Xulosa: nechta lead bilan gaplashgan (qo‘ng‘iroq bo‘lgan), jami qo‘ng‘iroq soni
    const talkedLeads = leads.filter((l) => (l.calls?.length || 0) > 0).length;
    const totalCalls = leads.reduce((sum, l) => sum + (l.calls?.length || 0), 0);
    const notCalled = summary?.not_called ?? leads.length - talkedLeads;
    const noComment = summary?.no_comment ?? leads.filter((l) => !l.last_comment).length;

    const chips = [
        { key: "", label: "Hammasi", count: leads.length },
        ...stages.map((s) => ({ key: s.name, label: s.name, count: s.count })),
        { key: NOT_CALLED, label: "Qo‘ng‘iroq qilinmagan", count: notCalled, warn: true },
        { key: NO_COMMENT, label: "Izohsiz", count: noComment, warn: true },
    ];

    return (
        <div className={styles.container}>
            <button className={styles.backBtn} onClick={() => navigate(-1)}>
                ← Orqaga
            </button>

            <div className={styles.pageHead}>
                <h2 className={styles.title}>
                    {operatorName ? `${operatorName} — leadlar` : "Leadlar"}
                </h2>
                <MonthSelect value={month} onChange={(m) => { setMonth(m); setSection(""); }} />
            </div>

            {loading ? (
                <p className={styles.centerText}>⏳ Yuklanmoqda...</p>
            ) : (
                <>
                    {/* Qisqacha statistika kartalari */}
                    <div className={styles.summaryRow}>
                        {[
                            { label: "Jami leadlar", value: leads.length },
                            { label: "Gaplashgan leadlar", value: talkedLeads },
                            { label: "Qo‘ng‘iroq qilinmagan", value: notCalled },
                            { label: "Izohsiz", value: noComment },
                            { label: "Jami qo‘ng‘iroqlar", value: totalCalls },
                        ].map((s) => (
                            <div key={s.label} className={styles.summaryCard}>
                                <div className={styles.summaryLabel}>{s.label}</div>
                                <div className={styles.summaryValue}>{s.value}</div>
                            </div>
                        ))}
                    </div>

                    {/* Voronka bosqichlari — har bosqichdagi mijozlar alohida */}
                    <div className={styles.stageChips} role="tablist" aria-label="Voronka bosqichlari">
                        {chips.map((c) => (
                            <button
                                key={c.key || "all"}
                                type="button"
                                role="tab"
                                aria-selected={section === c.key}
                                className={[
                                    styles.stageChip,
                                    section === c.key ? styles.stageChipActive : "",
                                    c.warn && c.count > 0 ? styles.stageChipWarn : "",
                                ].join(" ")}
                                onClick={() => setSection(c.key)}
                            >
                                {c.label} <span className={styles.stageCount}>{c.count}</span>
                            </button>
                        ))}
                    </div>

                    {visible.length === 0 ? (
                        <p className={styles.centerText}>🚫 Bu bo‘limda lead yo‘q</p>
                    ) : (
                        <div className={styles.tableWrapper}>
                            <table className={styles.table}>
                                <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Ism</th>
                                    <th>Telefon</th>
                                    <th>Holat</th>
                                    <th>Oxirgi izoh</th>
                                    <th>Qo‘ng‘iroqlar</th>
                                </tr>
                                </thead>

                                <tbody>
                                {visible.map((lead, index) => (
                                    <tr key={lead.id ?? index}>
                                        <td>{index + 1}</td>
                                        <td>{lead.name}</td>
                                        <td>
                                            <a href={`tel:${lead.phone}`} className={styles.phoneLink}>
                                                {lead.phone}
                                            </a>
                                        </td>
                                        <td>{lead.stage && <span className={styles.stageBadge}>{lead.stage}</span>}</td>
                                        <td className={styles.commentCell}>
                                            {lead.last_comment
                                                ? <span>💬 {lead.last_comment}</span>
                                                : <span className={styles.noComment}>Izoh yo‘q</span>}
                                        </td>

                                        <td>
                                            {lead.calls.length > 0 ? (
                                                <div className={styles.statusFlow}>
                                                    {lead.calls.map((c, i) => {
                                                        const calledAt = fmtDate(
                                                            c.created_at ?? c.call_date ?? c.datetime ?? c.date
                                                        );
                                                        const nextDate = fmtDate(
                                                            c.next_date ?? c.next_call_date ?? c.reschedule_date ?? c.before_date
                                                        );
                                                        return (
                                                            <React.Fragment key={c.id}>
                                                                <div className={styles.callItem}>
                                                                    <div className={styles.statusBox}>{c.filter}</div>

                                                                    {calledAt && (
                                                                        <span className={styles.callMeta}>
                                                                            🕒 {calledAt}
                                                                        </span>
                                                                    )}
                                                                    {nextDate && (
                                                                        <span className={styles.callMetaNext}>
                                                                            ⏭ {nextDate}
                                                                        </span>
                                                                    )}
                                                                    {c.comment && (
                                                                        <span className={styles.callComment}>💬 {c.comment}</span>
                                                                    )}

                                                                    {c.source === "phone_recorder" && (
                                                                        <span className={styles.callMeta} title="Admin telefonidan yozib olingan">
                                                                            📱 Telefon yozuvi
                                                                        </span>
                                                                    )}
                                                                    {c.audio && (
                                                                        <audio
                                                                            controls
                                                                            className={styles.audioPlayer}
                                                                            src={c.audio}
                                                                        />
                                                                    )}
                                                                    {c.recording && (
                                                                        <AiButton
                                                                            recording={c.recording}
                                                                            onClick={() => setSelected(c.recording)}
                                                                        />
                                                                    )}
                                                                </div>

                                                                {i < lead.calls.length - 1 && (
                                                                    <span className={styles.arrow}>➜</span>
                                                                )}
                                                            </React.Fragment>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <span className={styles.noComment}>Hali qo‘ng‘iroq qilinmagan</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}

            {selected && (
                <RecordingModal
                    key={recordingKey(selected)}
                    recording={selected}
                    onClose={() => setSelected(null)}
                    onAnalyzed={(full) => handleAnalyzed(recordingKey(selected), full)}
                />
            )}
        </div>
    );
}
