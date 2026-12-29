import api from "./api";
import { toast, errorMessage } from "../utils/toast";

// 💰 Oylik KPI hisoboti. Operator faqat o'zinikini, admin `userId` bilan istalgan operatornikini oladi.
// Xato bo'lsa toast chiqadi va null qaytadi.
async function call(request, fallback) {
    try {
        return (await request()).data;
    } catch (error) {
        toast.error(errorMessage(error, fallback));
        return null;
    }
}

export const getKpiReport = (month, userId = null) =>
    call(() => api.get("/kpi/report", { params: userId ? { month, user_id: userId } : { month } }), "Hisobotni olishda xatolik");

export const saveKpiReport = (payload) => call(() => api.put("/kpi/report", payload), "Hisobot saqlanmadi");

export const submitKpiReport = (id) => call(() => api.post(`/kpi/report/${id}/submit`), "Hisobot yuborilmadi");

export const approveKpiReport = (id) => call(() => api.post(`/kpi/report/${id}/approve`), "Hisobot tasdiqlanmadi");

export const returnKpiReport = (id, comment) =>
    call(() => api.post(`/kpi/report/${id}/return`, { comment }), "Hisobot qaytarilmadi");

export const getKpiList = (month) => call(() => api.get("/admin/kpi", { params: { month } }), "KPI ro'yxatini olishda xatolik");

export const getKpiRates = () => call(() => api.get("/admin/kpi/rates"), "Narxlarni olishda xatolik");

export const saveKpiRate = (branchId, rate) => call(() => api.put(`/admin/kpi/rates/${branchId}`, rate), "Narx saqlanmadi");
