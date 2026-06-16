async function loadGoals() {
  if (!requireAuth()) return;
  try {
    const goals = await apiGet("/smart-learning/goals");
    const form = document.getElementById("goals-form");
    form.dailyNewCardsTarget.value = goals.DailyNewCardsTarget;
    form.dailyReviewTarget.value = goals.DailyReviewTarget;
    form.dailyQuizTarget.value = goals.DailyQuizTarget;
  } catch (error) {
    showMessage("goals-message", "Không tải được dữ liệu. Vui lòng kiểm tra backend.", "error");
    console.error(error);
  }
}
async function saveGoals(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = {
    dailyNewCardsTarget: Number(form.dailyNewCardsTarget.value),
    dailyReviewTarget: Number(form.dailyReviewTarget.value),
    dailyQuizTarget: Number(form.dailyQuizTarget.value)
  };
  if (Object.values(data).some((value) => !Number.isInteger(value) || value < 0 || value > 500)) {
    return showMessage("goals-message", "Mục tiêu phải là số nguyên từ 0 đến 500.", "error");
  }
  try {
    await apiPut("/smart-learning/goals", data);
    showMessage("goals-message", "Đã lưu mục tiêu học tập.", "success");
  } catch (error) { showMessage("goals-message", error.message, "error"); }
}
document.addEventListener("DOMContentLoaded", () => { loadGoals(); document.getElementById("goals-form").addEventListener("submit", saveGoals); });
