// Lead statuslari kod bo'yicha (ADR-008). Nomlar o'zgarishi mumkin — mantiq faqat kodga tayanadi.
// Backend `/api/filters` har qatorga `code` beradi; eski javobda bo'lmasa, nomdan topiladi.

export const NEW = "new";
export const NO_ANSWER = "no_answer"; // «Telefon o'chiq / Ko'tarmadi» — 5 urinish, SMS
export const NO_TIME = "no_time"; // «Hozir vaqtim yo'q»
export const WILL_CALL = "will_call"; // «O'ylab ko'radi»
export const SCHEDULED = "scheduled";
export const WILL_VISIT = "will_visit"; // «Keladi»
export const WAITING_GROUP = "waiting_group";
export const TRIAL = "trial";
export const CONTRACT = "contract"; // «Shartnoma qiladi»
export const BAD = "bad"; // «Sifatsiz»

const LEGACY = {
    yangi: NEW,
    "telifon o'chiq / ko'tarmadi": NO_ANSWER,
    "hozir vaqtim yo'q": NO_TIME,
    "o'ylab ko'radi": WILL_CALL,
    keladi: WILL_VISIT,
    "shartnoma qiladi": CONTRACT,
    sifatsiz: BAD,
};

const norm = (name) =>
    (name || "").toLowerCase().replace(/[’‘ʻʼ`]/g, "'").replace(/\s+/g, " ").trim();

export function codeOf(filter) {
    if (!filter) return null;
    return filter.code || LEGACY[norm(filter.name)] || null;
}

export function byCode(filters, code) {
    return (filters || []).find((f) => codeOf(f) === code) || null;
}

// Operator kanbanidagi tartib: ish oqimi bo'yicha (bazadagi id tartibi emas)
const BOARD = [NEW, NO_ANSWER, NO_TIME, WILL_CALL, SCHEDULED, WILL_VISIT, TRIAL, WAITING_GROUP, CONTRACT];

export function boardColumns(filters) {
    const place = (f) => {
        const i = BOARD.indexOf(codeOf(f));
        return i === -1 ? BOARD.length : i;
    };
    return (filters || []).filter((f) => codeOf(f) !== BAD).sort((a, b) => place(a) - place(b) || a.id - b.id);
}

// Issiq/sovuq tanlanadigan bosqichlar (backend `statuses.TEMPERATURE` bilan bir xil)
export const TEMPERATURE = [WILL_VISIT, WILL_CALL, CONTRACT, SCHEDULED, WAITING_GROUP, TRIAL];
