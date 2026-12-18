import React, { useEffect, useRef, useState } from "react";
import { analyzeCall, analyzeRecording, formatCallDate, formatDuration, getAnalysisById } from "../../../api/aiService";
import CallAnalysisCard from "../../../components/CallAnalysisCard";
import { toast } from "../../../utils/toast";
import "./analytics.css";
import "./operators-manage.css";
import "../../../components/ai.css";

const POLL_MS = 4000;
const POLL_LIMIT_MS = 5 * 60 * 1000;

const finished = (status) => status === "analyzed" || status === "failed";

// Ball o'rnida / ostida ko'rinadigan izoh: mazmuni, rad etilish sababi yoki «hali yo'q»
export function recordingSummary(item) {
    if (item.status === "analyzed") return item.summary || "—";
    if (item.status === "failed") return item.error || "Baho qo‘yilmadi";
    return "Hali tahlil qilinmagan";
}

// 🤖 Bitta audioning to'liq tahlili — «AI tahlil» va «Qo'ng'iroqlar» sahifalarida bir xil oyna.
// recording — /admin/ai/recordings qatori (yoki /call_statistics dagi calls[].recording).
// Boshqa audio ochilganda key={recordingKey(item)} bilan yangidan yaratilsin.
export default function RecordingModal({ recording, onClose, onAnalyzed }) {
    const [item, setItem] = useState(recording);
    const [state, setState] = useState(recording.status === "analyzed" ? "loading" : "idle"); // loading | idle | starting | running
    const alive = useRef(true);
    const notify = useRef(onAnalyzed);
    notify.current = onAnalyzed;

    // Operator tahlilda aniqlanmagan bo'lishi mumkin — ro'yxatdagi ism yo'qolmasin
    const merge = (full) => setItem((prev) => ({ ...prev, ...full, operator: full.operator || prev.operator }));

    useEffect(() => {
        alive.current = true;
        if (recording.status === "analyzed") {
            getAnalysisById(recording.id).then((full) => {
                if (!alive.current) return;
                if (full) merge(full);
                setState("idle");
            });
        }
        return () => {
            alive.current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const analyzeNow = async () => {
        setState("starting");
        // ATS yozuvi — call_history_id, telefon yozuvi (mobil ilova) — call_id
        const started = item.call_history_id ? await analyzeRecording(item.call_history_id) : await analyzeCall(item.call_id);
        if (!alive.current) return;
        if (!started) {
            setState("idle");
            return;
        }
        merge(started);
        setState(finished(started.status) ? "idle" : "running");
    };

    // Server fonda tahlil qilyapti — tugaguncha holatini so'rab turamiz
    const runningId = state === "running" ? item.id : null;
    useEffect(() => {
        if (!runningId) return undefined;
        const startedAt = Date.now();
        const timer = setInterval(async () => {
            if (Date.now() - startedAt > POLL_LIMIT_MS) {
                setState("idle");
                toast.error("Tahlil cho‘zilib ketdi — birozdan keyin qayta oching");
                return;
            }
            const full = await getAnalysisById(runningId);
            if (!alive.current || !finished(full?.status)) return;
            merge(full);
            setState("idle");
            notify.current?.(full);
        }, POLL_MS);
        return () => clearInterval(timer);
    }, [runningId]);

    return (
        <div className="op-modal-overlay" onClick={onClose}>
            <div
                className="op-modal op-modal--wide"
                role="dialog"
                aria-label="Qo‘ng‘iroq tahlili"
                onClick={(e) => e.stopPropagation()}
            >
                <h3 className="op-modal__title">🤖 {item.lead?.name || item.phone || "Qo‘ng‘iroq"}</h3>
                {state === "loading" ? (
                    <p className="analytics-loading">⏳ Yuklanmoqda...</p>
                ) : item.status === "analyzed" ? (
                    <CallAnalysisCard analysis={item} defaultOpen transcriptOpen onChanged={onClose} />
                ) : (
                    <>
                        <p className="ai-note">
                            {item.operator || "—"} · {formatCallDate(item)} · {formatDuration(item.duration)}
                        </p>
                        <audio className="ai-audio" controls src={item.audio_url}>
                            Brauzeringiz audio'ni qo‘llab-quvvatlamaydi
                        </audio>
                        {state === "idle" ? (
                            <>
                                <p className="ai-note" style={{ margin: "12px 0" }}>{recordingSummary(item)}</p>
                                <button className="ai-btn" onClick={analyzeNow} type="button">
                                    🤖 {item.status === "failed" ? "Qayta tahlil qilish" : "Hozir tahlil qilish"}
                                </button>
                            </>
                        ) : (
                            <p className="ai-note" role="status" style={{ marginTop: 12 }}>
                                ⏳ AI tinglayapti. Odatda bir daqiqagacha, uzun suhbatda ko‘proq vaqt oladi
                            </p>
                        )}
                    </>
                )}
                <div className="op-modal__actions">
                    <button className="op-btn-cancel" onClick={onClose} type="button">
                        Yopish
                    </button>
                </div>
            </div>
        </div>
    );
}
