import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UsersCallsPage from "./UsersCallsPage";
import { getUserCallLeads } from "../../../api/leadService";
import { analyzeRecording, getAnalysisById } from "../../../api/aiService";

jest.mock("../../../api/leadService", () => ({ getUserCallLeads: jest.fn() }));
jest.mock("../../../api/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
jest.mock("../../../api/aiService", () => ({
    ...jest.requireActual("../../../api/aiService"),
    getAnalysisById: jest.fn(),
    analyzeRecording: jest.fn(),
}));

const SAMPLE = {
    status: true,
    leads: [
        { id: 1, name: "Aziz", phone: "998901", stage: "Keladi", last_comment: "Ota-onasi bilan gaplashadi",
          calls: [{ id: 11, filter: "Keladi", comment: "Ota-onasi bilan gaplashadi", created_at: "2026-11-10T08:00:00Z" }] },
        { id: 2, name: "Bobur", phone: "998902", stage: "Keladi", last_comment: null, calls: [] },
        { id: 3, name: "Dilnoza", phone: "998903", stage: "O'ylab ko'radi", last_comment: null,
          calls: [{ id: 12, filter: "O'ylab ko'radi", comment: null }] },
    ],
    stages: [{ name: "Keladi", count: 2 }, { name: "O'ylab ko'radi", count: 1 }],
    summary: { total: 3, not_called: 1, no_comment: 2 },
};

function renderPage(state = { name: "Sevinch", month: "2026-11" }) {
    return render(
        <MemoryRouter initialEntries={[{ pathname: "/admin/calls/7", state }]}>
            <Routes><Route path="/admin/calls/:userId" element={<UsersCallsPage />} /></Routes>
        </MemoryRouter>
    );
}

describe("UsersCallsPage", () => {
    beforeEach(() => {
        getUserCallLeads.mockReset();
        getUserCallLeads.mockResolvedValue(SAMPLE);
    });

    it("dashboard'dan kelgan oy bilan yuklaydi, bosqichlar sonlari bilan", async () => {
        renderPage();
        expect(await screen.findByRole("tab", { name: /Keladi 2/ })).toBeInTheDocument();
        expect(getUserCallLeads).toHaveBeenCalledWith("7", "2026-11");
        expect(screen.getByRole("tab", { name: /Qo‘ng‘iroq qilinmagan 1/ })).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: /Izohsiz 2/ })).toBeInTheDocument();
        expect(screen.getAllByRole("row")).toHaveLength(4);   // sarlavha + 3 lead
    });

    it("bosqich tanlansa faqat o'sha mijozlar; izohsizlar alohida", async () => {
        renderPage();
        fireEvent.click(await screen.findByRole("tab", { name: /O'ylab ko'radi 1/ }));
        expect(screen.getAllByRole("row")).toHaveLength(2);
        expect(screen.getByRole("row", { name: /Dilnoza/ })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("tab", { name: /Izohsiz/ }));
        const rows = screen.getAllByRole("row").slice(1);
        expect(rows.map((r) => within(r).getAllByRole("cell")[1].textContent)).toEqual(["Bobur", "Dilnoza"]);
        expect(within(rows[0]).getByText("Izoh yo‘q")).toBeInTheDocument();
    });

    it("izoh va qo'ng'iroq izohi ko'rinadi; oy almashsa qayta yuklaydi", async () => {
        renderPage();
        const row = await screen.findByRole("row", { name: /Aziz/ });
        expect(within(row).getAllByText(/Ota-onasi bilan gaplashadi/)).toHaveLength(2);

        fireEvent.change(screen.getByRole("combobox", { name: "Oy" }), { target: { value: "" } });
        expect(getUserCallLeads).toHaveBeenLastCalledWith("7", "");
    });

    describe("AI tahlili", () => {
        const recording = (extra) => ({
            id: 5, call_history_id: 50, status: "analyzed", total_score: 88, operator: "Sevinch", lead: { name: "Aziz" },
            called_at: "2026-11-10T08:00:00Z", duration: 90, short: false, audio_url: "https://ats/a.mp3", ...extra,
        });
        const withCalls = (...calls) => ({ ...SAMPLE, leads: [{ ...SAMPLE.leads[0], calls }] });
        const call = (id, rec) => ({ id, filter: "Keladi", audio: `https://ats/${id}.mp3`, recording: rec });

        beforeEach(() => {
            getAnalysisById.mockReset();
            analyzeRecording.mockReset();
        });
        afterEach(() => jest.useRealTimers());

        it("audio ostida ball turadi, bosilsa to'liq tahlil ochiladi", async () => {
            getUserCallLeads.mockResolvedValue(withCalls(call(11, recording()), { id: 12, filter: "Keladi", audio: null }));
            getAnalysisById.mockResolvedValue(recording({ operator: null, transcript: "Operator: Salom", summary: "Keladi" }));
            renderPage();
            const buttons = await screen.findAllByRole("button", { name: /AI/ });
            expect(buttons).toHaveLength(1);                         // audiosiz qo'ng'iroqda tugma yo'q
            expect(buttons[0]).toHaveTextContent("88");
            fireEvent.click(buttons[0]);
            const dialog = await screen.findByRole("dialog");
            expect(await within(dialog).findByText("Operator: Salom")).toBeInTheDocument();
            expect(getAnalysisById).toHaveBeenCalledWith(5);
            expect(within(dialog).getByText("Sevinch")).toBeInTheDocument();
        });

        it("tahlil qilinmagani shu yerda tahlil qilinadi va ball sahifada yangilanadi", async () => {
            getUserCallLeads.mockResolvedValue(withCalls(call(11, recording({ id: null, status: null, total_score: null }))));
            analyzeRecording.mockResolvedValue({ id: 9, status: "pending" });
            getAnalysisById.mockResolvedValue({ id: 9, status: "analyzed", total_score: 73, transcript: "Operator: Alo" });
            renderPage();
            fireEvent.click(await screen.findByRole("button", { name: /AI tahlil qilinmagan/ }));
            jest.useFakeTimers();
            await act(async () => {
                fireEvent.click(screen.getByRole("button", { name: /Hozir tahlil qilish/ }));
            });
            expect(analyzeRecording).toHaveBeenCalledWith(50);
            await act(async () => jest.advanceTimersByTime(4000));
            expect(within(screen.getByRole("dialog")).getByText("Operator: Alo")).toBeInTheDocument();
            fireEvent.click(screen.getByRole("button", { name: "Yopish" }));
            expect(screen.getByRole("button", { name: /73\s*AI tahlili/ })).toBeInTheDocument();
            expect(getUserCallLeads).toHaveBeenCalledTimes(1);
        });
    });
});
