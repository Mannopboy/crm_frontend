import api from "./api";
import { toast, errorMessage } from "../utils/toast";

// ⚠️ Serverda AI_ANALYSIS_ENABLED=0 bo'lsa endpointlar ishlaydi, lekin
// ma'lumot bo'sh keladi (analyses: [], avg_score: null). UI shuni hisobga oladi.

// 🤖 Bitta qo'ng'iroq tahlili — GET /call_analysis/<call_id>
// ⚠️ Faqat CRM'da `call` qatori bor yozuvlar uchun ishlaydi. Kiruvchi qo'ng'iroqlar
// va `flask ai-backfill` yozuvlarida call_id null — getAnalysisById() ishlatilsin.
export async function getCallAnalysis(callId) {
    try {
        const res = await api.get(`/call_analysis/${callId}`);
        return res.data?.analysis || null;
    } catch (error) {
        if (error?.response?.status !== 404) {
            toast.error(errorMessage(error, "Tahlilni olishda xatolik"));
        }
        return null;
    }
}

// 🤖 Tahlil o'z id'si bo'yicha — GET /ai/analysis/<analysis_id>
// call_id null bo'lganda ham ishlaydi, transkript javobda keladi.
// Tavsiya etilgan yo'l: call_id o'rniga analysis.id ishlatiladi.
export async function getAnalysisById(analysisId) {
    try {
        const res = await api.get(`/ai/analysis/${analysisId}`);
        return res.data?.analysis || res.data || null;
    } catch (error) {
        if (error?.response?.status !== 404) {
            toast.error(errorMessage(error, "Tahlilni olishda xatolik"));
        }
        return null;
    }
}

// 📈 Lead bo'yicha tahlillar — GET /lead_statistics/<user_lead_id>/analysis
export async function getLeadAnalyses(userLeadId) {
    try {
        const res = await api.get(`/lead_statistics/${userLeadId}/analysis`);
        return {
            average_score: res.data?.average_score ?? null,
            analyses: res.data?.analyses || [],
        };
    } catch (error) {
        toast.error(errorMessage(error, "Tahlilni olishda xatolik"));
        return { average_score: null, analyses: [] };
    }
}

// 🏆 Operatorlar reytingi — GET /admin/ai/operators?period=
export async function getAiOperators(period = "all") {
    try {
        const res = await api.get("/admin/ai/operators", { params: { period } });
        return res.data?.operators || [];
    } catch (error) {
        toast.error(errorMessage(error, "AI reytingini olishda xatolik"));
        return null;
    }
}

// 🎧 Barcha audiolar va tahlili — GET /admin/ai/recordings
// status: all | analyzed | waiting (navbatda yoki tahlil qilinmagan) | failed.
// Transkript ro'yxatda kelmaydi — to'liq tahlil getAnalysisById() bilan olinadi.
// source: ats (default) | phone — admin mobil ilovasi yuklagan telefon yozuvlari
export async function getAiRecordings({ period = "all", status = "all", operatorId, page = 1, perPage = 50, source = "ats" } = {}) {
    try {
        const params = { period, status, page, per_page: perPage };
        if (source !== "ats") params.source = source;
        if (operatorId) params.operator_id = operatorId;
        const res = await api.get("/admin/ai/recordings", { params });
        return {
            total: res.data?.total ?? 0,
            counts: res.data?.counts || {},
            recordings: res.data?.recordings || [],
        };
    } catch (error) {
        toast.error(errorMessage(error, "Qo‘ng‘iroqlarni olishda xatolik"));
        return null;
    }
}

// 🤖 Bitta audioni hozir tahlil qilish — POST /admin/ai/recordings/<call_history_id>/analyze
// Server fonda ishlaydi: natijani getAnalysisById() bilan so'rab turish kerak.
export async function analyzeRecording(callHistoryId) {
    try {
        const res = await api.post(`/admin/ai/recordings/${callHistoryId}/analyze`);
        return res.data?.analysis || null;
    } catch (error) {
        toast.error(errorMessage(error, "Tahlilni boshlab bo‘lmadi"));
        return null;
    }
}

// 📱 Telefon yozuvini hozir tahlil qilish — POST /admin/ai/calls/<call_id>/analyze
export async function analyzeCall(callId) {
    try {
        const res = await api.post(`/admin/ai/calls/${callId}/analyze`);
        return res.data?.analysis || null;
    } catch (error) {
        toast.error(errorMessage(error, "Tahlilni boshlab bo‘lmadi"));
        return null;
    }
}

// Ro'yxatdagi yozuvning barqaror kaliti: ATS — call_history_id, telefon yozuvi — call_id
export const recordingKey = (item) => (item?.call_history_id ? `h${item.call_history_id}` : `c${item?.call_id}`);

// 📉 Past ballar — GET /admin/ai/low-scores?below=&period=&with_transcript=
// withTranscript=true bo'lsa javobda analyses[].transcript ham keladi —
// modalda ko'rsatish uchun ikkinchi so'rov kerak bo'lmaydi. Backendda default o'chiq.
export async function getAiLowScores({ below = 20, period = "all", withTranscript = false } = {}) {
    try {
        const params = { below, period };
        if (withTranscript) params.with_transcript = 1;
        const res = await api.get("/admin/ai/low-scores", { params });
        return {
            count: res.data?.count ?? 0,
            analyses: res.data?.analyses || [],
        };
    } catch (error) {
        toast.error(errorMessage(error, "Past ballarni olishda xatolik"));
        return null;
    }
}

// 💡 Umumiy insight — GET /admin/ai/insights?period=
export async function getAiInsights(period = "all") {
    try {
        const res = await api.get("/admin/ai/insights", { params: { period } });
        return res.data;
    } catch (error) {
        toast.error(errorMessage(error, "Insightlarni olishda xatolik"));
        return null;
    }
}

// 🔁 Qayta tahlil (admin) — POST /call_analysis/<id>/reanalyze
export async function reanalyzeCall(id, { keepTranscript = true, now = true } = {}) {
    try {
        const params = { now: now ? 1 : 0 };
        if (!keepTranscript) params.keep_transcript = 0;
        const res = await api.post(`/call_analysis/${id}/reanalyze`, null, { params });
        return res.data;
    } catch (error) {
        return { status: false, message: errorMessage(error) };
    }
}

// ──────────────── UI yordamchilari ────────────────

// Ball rangi: ≥80 yashil · 50–79 sariq · <50 qizil
export function scoreColor(score) {
    if (score == null) return "#94a3b8";
    if (score >= 80) return "#16a34a";
    if (score >= 50) return "#d97706";
    return "#dc2626";
}

export function scoreClass(score) {
    if (score == null) return "ai-score--none";
    if (score >= 80) return "ai-score--good";
    if (score >= 50) return "ai-score--mid";
    return "ai-score--bad";
}

// Qo'ng'iroq vaqti: called_at (ATS, UTC "Z" bilan) — created_at esa navbatga qo'yilgan vaqt
export function formatCallDate(item) {
    const value = item?.called_at || item?.created_at;
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return "—";
    const two = (n) => String(n).padStart(2, "0");
    return `${two(date.getDate())}.${two(date.getMonth() + 1)}.${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

// 95 → "1:35"
export function formatDuration(seconds) {
    if (seconds == null) return "—";
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// status → foydalanuvchiga ko'rsatiladigan holat
export const AI_STATUS_TEXT = {
    pending: "⏳ Tahlil qilinmoqda…",
    transcribed: "⏳ Tahlil qilinmoqda…",
    analyzed: null, // ball ko'rsatiladi
    failed: "⚠️ Tahlil qilinmadi",
};

export const CRITERIA_LABELS = {
    greeting: "Salomlashish",
    needs_identification: "Ehtiyojni aniqlash",
    handling_objections: "E'tirozlar bilan ishlash",
    closing: "Yakunlash",
    soft_skills: "Muloqot madaniyati",
};
