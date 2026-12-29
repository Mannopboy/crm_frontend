import React, { useState } from "react";

export const TARGET_NAMES = { turon: "Turon", gennis: "Gennis" };

const FIELDS = [
    { name: "surname", label: "Familiya", required: true },
    { name: "name", label: "Ism", required: true },
    { name: "father_name", label: "Otasining ismi" },
    { name: "phone", label: "Telefon", type: "tel", required: true, placeholder: "+998901234567" },
    { name: "birth_date", label: "Tug‘ilgan sana", type: "date" },
    { name: "parent_name", label: "Ota-ona ismi" },
    { name: "parent_phone", label: "Ota-ona telefoni", type: "tel", placeholder: "+998901234567" },
];

// VZ-20: shartnomada o'quvchi ma'lumoti. Lid ko'pincha ota-ona, shuning uchun ism operator tasdig'isiz yuborilmaydi.
export default function StudentModal({ target, leadName, initial = {}, submitLabel, saving = false, error = "", onSubmit, onClose }) {
    const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.name, initial[f.name] || ""])));
    const missing = FIELDS.some((f) => f.required && !form[f.name].trim());

    const handleSubmit = (e) => {
        e.preventDefault();
        if (missing || saving) return;
        onSubmit(Object.fromEntries(FIELDS.map((f) => [f.name, form[f.name].trim() || null])));
    };

    return (
        <div className="custom-modal-overlay">
            <form className="custom-modal student-modal" role="dialog" aria-label="O‘quvchi ma’lumoti" onSubmit={handleSubmit}>
                <h3 className="custom-modal-title">🎓 O‘quvchi ma’lumoti</h3>
                <p>
                    {TARGET_NAMES[target]} tizimida ro‘yxatga olinadi. Lid ota-ona bo‘lsa, <strong>o‘quvchining</strong> ism-familiyasini
                    yozing.
                    {leadName && ` Lid: ${leadName}.`}
                </p>
                <div className="student-modal__grid">
                    {FIELDS.map((f) => (
                        <label key={f.name}>
                            {f.label}
                            {f.required && " *"}
                            <input
                                className="custom-modal-input"
                                type={f.type || "text"}
                                maxLength={120}
                                placeholder={f.placeholder}
                                value={form[f.name]}
                                onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                            />
                        </label>
                    ))}
                </div>
                {error && <p className="student-modal__error" role="alert">⚠️ {error}</p>}
                <div className="custom-modal-actions">
                    <button type="button" className="btn-cancel" onClick={onClose} disabled={saving}>
                        Bekor
                    </button>
                    <button type="submit" className="btn-save" disabled={saving || missing}>
                        {saving ? "Saqlanmoqda..." : submitLabel}
                    </button>
                </div>
            </form>
        </div>
    );
}

const STATUS = {
    need_info: { text: "ma’lumot kerak", mark: "🎓", action: "To‘ldirish" },
    queued: { text: "navbatda", mark: "⏳", action: "Tahrirlash" },
    failed: { text: "qabul qilinmadi", mark: "⚠️", action: "Tuzatish" },
    sent: { text: "ro‘yxatga olindi", mark: "✅" },
};

// «Shartnoma qilgan leadlar» ro'yxatidagi holat qatori
export function RegistrationStatus({ registration, onOpen }) {
    const view = STATUS[registration?.status];
    if (!view) return null;
    return (
        <div className={`registration-status registration-status--${registration.status}`}>
            <span>
                {view.mark} {TARGET_NAMES[registration.target]}: {view.text}
                {registration.status === "failed" && registration.error && ` (${registration.error})`}
            </span>
            {view.action && (
                <button type="button" className="btn-reassign" onClick={onOpen}>
                    {view.action}
                </button>
            )}
        </div>
    );
}
