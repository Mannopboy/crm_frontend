import React from "react";
import * as S from "../../utils/statuses";

const DATE_OPTS = {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
};

function fmt(value) {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString("uz-UZ", DATE_OPTS);
}

// "Yangi" filtrida lead qanchalik "issiq" ekanini rang bilan ko'rsatamiz
function temperatureClass(lead, filter) {
    if (S.codeOf(filter) !== S.NEW) return "";
    if (!lead.date) return "";
    const diffMinutes = (Date.now() - new Date(lead.date).getTime()) / 60000;
    if (diffMinutes < 15) return "lead-hot";
    if (diffMinutes < 30) return "lead-warm";
    return "lead-cold";
}

// Bitta lead kartasi. Barcha amallar tashqaridan prop orqali keladi.
export default function LeadCardItem({
    lead,
    filter,
    callCount,
    onDragStart,
    onCall,
    onEdit,
    onDelete,
    onDetails,
    onTransfer,
    onCame,
    onDidNotCome,
    onContract,
    onTemperature,
    onAcceptSuggestion,
    onDismissSuggestion,
}) {
    const code = S.codeOf(filter);

    const isPhoneFilter = code === S.NO_ANSWER;
    const isComing = code === S.WILL_VISIT;
    const isContract = code === S.CONTRACT;
    // Keyingi qo'ng'iroq sanasi ko'rinadigan bosqichlar
    const isRecall = [S.NO_TIME, S.WILL_CALL, S.SCHEDULED, S.WAITING_GROUP, S.TRIAL].includes(code);
    const canTransfer = code === S.NEW || code === S.NO_ANSWER;

    // 🌡️ Issiq/sovuq select faqat qiziqish bosqichlarida ko'rinadi (backend ham shuni tekshiradi)
    const showTemperature = S.TEMPERATURE.includes(code);

    return (
        <div
            className={`lead-card ${temperatureClass(lead, filter)}`}
            draggable
            onDragStart={() => onDragStart(lead)}
        >
            <h3>{lead.lead}</h3>
            <p>{lead.phone}</p>
            <p className="lead-source">📍 {lead.source || "—"}</p>
            <p className="lead-date">
                {fmt(lead.date) ? (
                    <span className="date-badge">🕒 {fmt(lead.date)}</span>
                ) : (
                    <span className="date-badge-empty">⏳ Sana yo‘q</span>
                )}
                {lead.come && <span className="came-badge">✅ Kelgan</span>}
            </p>

            {showTemperature && (
                // draggable karta ustida select bilan ishlashda drag boshlanib ketmasin
                <div className="lead-temp" draggable onDragStart={(e) => e.stopPropagation()}>
                    <span className="lead-temp__icon">🌡️</span>
                    <select
                        className={`lead-temp__select lead-temp__select--${lead.temperature || "none"}`}
                        value={lead.temperature || ""}
                        onChange={(e) => onTemperature?.(lead, e.target.value || null)}
                    >
                        <option value="">— tanlang —</option>
                        <option value="issiq">🔥 Issiq</option>
                        <option value="sovuq">❄️ Sovuq</option>
                    </select>
                </div>
            )}

            {lead.ai_suggestion && (
                // Telefon yozuvi yoki ATS qo'ng'irog'idan AI taklifi — operator tasdiqlaydi yoki rad etadi
                <div
                    className="lead-ai"
                    title={lead.ai_suggestion.summary || ""}
                    draggable
                    onDragStart={(e) => e.stopPropagation()}
                >
                    <span className="lead-ai__text">
                        🤖 AI taklifi: <strong>{lead.ai_suggestion.name}</strong>
                    </span>
                    <button
                        type="button"
                        className="lead-ai__accept"
                        title="Qabul qilish"
                        onClick={() => onAcceptSuggestion?.(lead)}
                    >
                        ✓
                    </button>
                    <button
                        type="button"
                        className="lead-ai__dismiss"
                        title="Rad etish"
                        onClick={() => onDismissSuggestion?.(lead)}
                    >
                        ✕
                    </button>
                </div>
            )}

            <div className="lead-actions">
                {isPhoneFilter && <p className="call-count">📞 {callCount || 0}/5</p>}

                <button onClick={() => onCall(lead, filter)} title="Qo‘ng‘iroq">
                    📞
                </button>

                <button className="btn-history" title="Tarix va AI tahlil" onClick={() => onDetails(lead)}>
                    🕘
                </button>

                <button className="btn-edit" title="Tahrirlash" onClick={() => onEdit(lead)}>
                    ✏️
                </button>

                <button className="btn-delete" title="O‘chirish" onClick={() => onDelete(lead)}>
                    🗑️
                </button>

                {canTransfer && (
                    <button className="btn-transfer" onClick={() => onTransfer(lead)}>
                        🔄 O‘tkazish
                    </button>
                )}

                {isComing && (
                    <>
                        <button onClick={() => onCame(lead)}>✅ Keldi</button>
                        <button onClick={() => onDidNotCome(lead)} className="btn-cancel">
                            ❌ Kelmadi
                        </button>
                    </>
                )}

                {isContract && (
                    <button onClick={() => onContract(lead)} className="btn-contract">
                        📄 Shartnoma qildi
                    </button>
                )}

                {isRecall && lead.date && (
                    <p className="recall-time">🔔 Qayta qo‘ng‘iroq: {fmt(lead.date)}</p>
                )}

                {isComing && (
                    <div className="lead-dates">
                        {fmt(lead.date) && (
                            <p className="recall-time">
                                📅 <strong>Kelish sanasi:</strong> {fmt(lead.date)}
                            </p>
                        )}
                        {fmt(lead.before_date) && (
                            <p className="recall-time">
                                ⏰ <strong>Eslatma:</strong> {fmt(lead.before_date)}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
