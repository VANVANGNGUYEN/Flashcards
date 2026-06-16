let importTemplate;

async function loadImportPage() {
  if (!requireAuth()) return;
  const select = document.getElementById("import-set");
  try {
    const [sets, template] = await Promise.all([
      apiGet("/sets/my"),
      apiGet("/import/template")
    ]);
    importTemplate = template;
    if (!sets.length) {
      select.innerHTML = '<option value="">Bạn chưa có list nào</option>';
      showEmpty(document.getElementById("import-result"), "Bạn cần tạo list trước khi import.", "Tạo list", "create-set.html");
      return;
    }
    select.insertAdjacentHTML("beforeend", sets.map((set) =>
      `<option value="${set.SetId}">${escapeHtml(set.Title)} (${set.CardCount || 0} từ)</option>`).join(""));
  } catch (error) {
    showMessage("import-message", error.message, "error");
  }
}

function downloadImportTemplate() {
  const sample = importTemplate?.sample || {
    Term: "improve", Definition: "cải thiện",
    Example: "Regular practice will improve your fluency.",
    ExampleMeaning: "Việc luyện tập thường xuyên sẽ cải thiện sự lưu loát của bạn.",
    Pronunciation: "/ɪmˈpruːv/", PartOfSpeech: "verb", ImageUrl: ""
  };
  const columns = Object.keys(sample);
  const escapeCsv = (value) => `"${String(value || "").replaceAll('"', '""')}"`;
  const csv = `\uFEFF${columns.join(",")}\r\n${columns.map((key) => escapeCsv(sample[key])).join(",")}`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "flashcards-import-template.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

function renderImportResult(data, setId) {
  const host = document.getElementById("import-result");
  const issues = [...(data.errors || []), ...(data.warnings || [])];
  host.innerHTML = `
    <section class="panel import-summary">
      <div class="section-heading"><div><span class="kicker">KẾT QUẢ</span><h2>Import hoàn tất</h2></div>
        <a class="button button-primary small" href="set-detail.html?id=${setId}">Mở list</a></div>
      <div class="result-stats advanced-stats">
        <div><strong>${data.totalRows}</strong><span>Tổng dòng</span></div>
        <div><strong>${data.successRows}</strong><span>Thành công</span></div>
        <div><strong>${data.failedRows}</strong><span>Thất bại</span></div>
      </div>
      ${issues.length ? `<div class="import-errors">${issues.map((item) =>
        `<div><strong>Dòng ${item.row}:</strong> ${escapeHtml(item.reason)}</div>`).join("")}</div>` : ""}
    </section>`;
}

async function submitImport(event) {
  event.preventDefault();
  const setId = document.getElementById("import-set").value;
  const file = document.getElementById("import-file").files[0];
  if (!setId || !file) return window.showToast?.("Hãy chọn list và file cần import.", "warning");
  const button = event.currentTarget.querySelector("button[type='submit']");
  const formData = new FormData();
  formData.append("file", file);
  button.disabled = true;
  button.textContent = "Đang import...";
  try {
    const data = await apiUpload(`/import/cards/${setId}`, formData);
    renderImportResult(data, setId);
    window.showToast?.(`Đã thêm ${data.successRows} flashcard.`, "success");
  } catch (error) {
    showMessage("import-message", error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = "Import flashcard";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadImportPage();
  document.getElementById("import-form").addEventListener("submit", submitImport);
  document.getElementById("download-template").addEventListener("click", downloadImportTemplate);
});
