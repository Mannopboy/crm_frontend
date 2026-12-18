import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import AiRecordings from "./AiRecordings";
import { analyzeCall, analyzeRecording, getAiOperators, getAiRecordings, getAnalysisById } from "../../../api/aiService";

jest.mock("../../../api/aiService", () => ({
    ...jest.requireActual("../../../api/aiService"),
    getAiRecordings: jest.fn(),
    getAiOperators: jest.fn(),
    getAnalysisById: jest.fn(),
    analyzeRecording: jest.fn(),
    analyzeCall: jest.fn(),
}));
jest.mock("../../../api/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

const GOOD = {
    id: 5, call_history_id: 50, status: "analyzed", total_score: 91, operator: "Diyora Z", phone: "998901112233",
    lead: { id: 1, name: "Aziz ota" }, called_at: "2026-12-14T06:00:00Z", duration: 95, short: false, direction: "out",
    summary: "Mijoz sinov darsiga keladi", audio_url: "https://ats/good.mp3",
};
const OLD = {
    id: null, call_history_id: 51, status: null, total_score: null, operator: "ats_login", phone: "998905556677",
    lead: null, called_at: "2026-06-20T06:00:00Z", duration: 12, short: true, direction: "in", audio_url: "https://ats/old.mp3",
};
const FAILED = { ...OLD, id: 7, call_history_id: 52, status: "failed", error: "Transkript bo'sh", short: false };
const FULL = { ...GOOD, transcript: "Operator: Assalomu alaykum", criteria_max: { greeting: 15 }, criteria_scores: { greeting: 14 } };

const list = (recordings, total = recordings.length) => ({
    total, counts: { all: total, analyzed: 1, waiting: 1, failed: 1 }, recordings,
});

const openRow = async (name) => {
    const row = await screen.findByRole("row", { name });
    fireEvent.click(within(row).getByRole("button", { name: "Batafsil" }));
    return screen.findByRole("dialog");
};

describe("AiRecordings", () => {
    beforeEach(() => {
        [getAiRecordings, getAiOperators, getAnalysisById, analyzeRecording, analyzeCall].forEach((f) => f.mockReset());
        getAiRecordings.mockResolvedValue(list([GOOD, OLD, FAILED]));
        getAiOperators.mockResolvedValue([{ id: 9, name: "Diyora Z" }]);
        getAnalysisById.mockResolvedValue(FULL);
    });
    afterEach(() => jest.useRealTimers());

    it("yaxshi ballisi ham, tahlil qilinmagani ham ro'yxatda", async () => {
        render(<AiRecordings period="month" />);
        const good = await screen.findByRole("row", { name: /Aziz ota/ });
        expect(good).toHaveTextContent("91");
        expect(good).toHaveTextContent("1:35");
        expect(good).toHaveTextContent("Mijoz sinov darsiga keladi");
        const old = screen.getByRole("row", { name: /ats_login .*Hali tahlil qilinmagan/ });
        expect(old).toHaveTextContent("qisqa");
        expect(old).toHaveTextContent("998905556677");
        expect(getAiRecordings).toHaveBeenCalledWith(expect.objectContaining({ period: "month", status: "all", page: 1 }));
    });

    it("Batafsil to'liq tahlilni transkripti bilan ochadi", async () => {
        render(<AiRecordings period="month" />);
        const dialog = await openRow(/Aziz ota/);
        expect(await within(dialog).findByText("Operator: Assalomu alaykum")).toBeInTheDocument();
        expect(getAnalysisById).toHaveBeenCalledWith(5);
        expect(within(dialog).getByText("14/15")).toBeInTheDocument();
        expect(dialog.querySelector("audio")).toHaveAttribute("src", "https://ats/good.mp3");
    });

    it("holat va operator filtri birinchi sahifadan so'raydi", async () => {
        getAiRecordings.mockResolvedValue(list([GOOD], 120));
        render(<AiRecordings period="all" />);
        fireEvent.click(await screen.findByRole("button", { name: /Keyingi/ }));
        await waitFor(() => expect(getAiRecordings).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
        fireEvent.click(screen.getByRole("button", { name: /^Tahlil qilinmagan/ }));
        await waitFor(() =>
            expect(getAiRecordings).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, status: "waiting" }))
        );
        fireEvent.change(screen.getByLabelText("Operator"), { target: { value: "9" } });
        await waitFor(() =>
            expect(getAiRecordings).toHaveBeenLastCalledWith(expect.objectContaining({ operatorId: "9" }))
        );
    });

    it.each([
        ["tahlil qilinmagan", /Hali tahlil qilinmagan/, 51, "Hozir tahlil qilish"],
        ["baho qo'yilmagan", /Transkript bo'sh/, 52, "Qayta tahlil qilish"],
    ])("%s audio shu yerning o'zida tahlil qilinadi", async (_, row, historyId, button) => {
        analyzeRecording.mockResolvedValue({ id: 77, status: "pending", operator: null });
        getAnalysisById
            .mockResolvedValueOnce({ id: 77, status: "transcribed" })
            .mockResolvedValue({ ...FULL, id: 77, transcript: "Operator: Eski suhbat" });
        render(<AiRecordings period="all" />);
        const dialog = await openRow(row);
        expect(dialog.querySelector("audio")).toHaveAttribute("src", "https://ats/old.mp3");
        expect(getAnalysisById).not.toHaveBeenCalled();

        jest.useFakeTimers();
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: new RegExp(button) }));
        });
        expect(analyzeRecording).toHaveBeenCalledWith(historyId);
        expect(within(dialog).getByRole("status")).toHaveTextContent("AI tinglayapti");
        await act(async () => jest.advanceTimersByTime(4000));
        expect(within(dialog).getByRole("status")).toBeInTheDocument();          // hali tugamagan
        await act(async () => jest.advanceTimersByTime(4000));
        expect(within(dialog).getByText("Operator: Eski suhbat")).toBeInTheDocument();
        expect(getAiRecordings).toHaveBeenCalledTimes(2);                        // ro'yxat yangilandi
    });

    it("yuklash xatosi «qo'ng'iroq yo'q» deb ko'rsatilmaydi", async () => {
        getAiRecordings.mockResolvedValue(null);
        render(<AiRecordings period="month" />);
        expect(await screen.findByText(/yuklab bo‘lmadi/)).toBeInTheDocument();
        expect(screen.queryByText(/qo‘ng‘iroq yo‘q/)).not.toBeInTheDocument();
    });

    it("server rad etsa tugma qaytadi", async () => {
        analyzeRecording.mockResolvedValue(null);
        render(<AiRecordings period="all" />);
        const dialog = await openRow(/Hali tahlil qilinmagan/);
        fireEvent.click(within(dialog).getByRole("button", { name: /Hozir tahlil qilish/ }));
        expect(await within(dialog).findByRole("button", { name: /Hozir tahlil qilish/ })).toBeInTheDocument();
    });
    it("📱 Telefon yozuvlari alohida ro'yxatda, tahlil call_id bo'yicha boshlanadi", async () => {
        const PHONE = { ...OLD, call_history_id: null, call_id: 77, source: "phone_recorder", operator: "Ali V",
                        lead: { id: 3, name: "Telefon mijoz" }, audio_url: "https://crm/api/calls/77/audio/file?exp=1&sig=x" };
        getAiRecordings.mockImplementation(async ({ source }) => (source === "phone" ? list([PHONE]) : list([GOOD])));
        analyzeCall.mockResolvedValue({ ...PHONE, id: 9, status: "pending" });
        render(<AiRecordings period="month" />);
        await screen.findByRole("row", { name: /Aziz ota/ });
        expect(screen.getByRole("button", { name: "📞 ATS" })).toHaveAttribute("aria-pressed", "true");
        fireEvent.click(screen.getByRole("button", { name: "📱 Telefon" }));
        await waitFor(() => expect(getAiRecordings).toHaveBeenLastCalledWith(expect.objectContaining({ source: "phone", page: 1 })));
        const dialog = await openRow(/Telefon mijoz/);
        fireEvent.click(within(dialog).getByRole("button", { name: /Hozir tahlil qilish/ }));
        await waitFor(() => expect(analyzeCall).toHaveBeenCalledWith(77));
        expect(analyzeRecording).not.toHaveBeenCalled();
    });
});
