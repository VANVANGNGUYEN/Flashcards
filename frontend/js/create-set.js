let editingId = 0;
async function loadSetForm() {
  if (!requireAuth()) return;
  editingId = getQueryId();
  try {
    const categories = await apiGet("/sets/meta/categories");
    document.getElementById("category-select").insertAdjacentHTML("beforeend", categories.map((item) => `<option value="${item.CategoryId}">${escapeHtml(item.CategoryName)}</option>`).join(""));
  } catch (error) {
    console.warn("Khong tai duoc danh muc:", error.message);
  }

  try {
    if (editingId) {
      const set = await apiGet(`/sets/detail/${editingId}`);
      const form = document.getElementById("set-form");
      form.title.value = set.Title;
      form.description.value = set.Description || "";
      form.categoryId.value = set.CategoryId || "";
      form.isPublic.checked = Boolean(set.IsPublic);
      document.getElementById("form-kicker").textContent = "CHỈNH SỬA";
      document.getElementById("form-title").textContent = "Cập nhật bộ từ";
    }
  } catch (error) { showMessage("set-form-message", error.message, "error"); }
}
async function submitSet(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const payload = { title: form.title.value.trim(), description: form.description.value.trim(), categoryId: form.categoryId.value ? Number(form.categoryId.value) : null, isPublic: form.isPublic.checked };
    if (editingId) await apiPut(`/sets/${editingId}`, payload); else await apiPost("/sets", payload);
    queueToast(editingId ? "Đã cập nhật list từ." : "Đã tạo list mới.", "success");
    setTimeout(() => { location.href = "my-sets.html"; }, 180);
  } catch (error) { showMessage("set-form-message", error.message, "error"); }
  finally { button.disabled = false; }
}
document.addEventListener("DOMContentLoaded", () => { loadSetForm(); document.getElementById("set-form").addEventListener("submit", submitSet); });
