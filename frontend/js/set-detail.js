let currentSet;
let isOwner = false;

function renderWord(card) {
  const image = card.ImageUrl || DEFAULT_WORD_IMAGE;
  const user = getCurrentUser();
  const actions = `${isOwner ? `<button class="button button-light small" onclick="openCardForm(${card.CardId})">Sửa</button><button class="button button-danger small" onclick="deleteCard(${card.CardId})">Xóa</button>` : ""}${user ? `<button class="button button-light small" onclick="openCardReport(${card.CardId})">Báo lỗi thẻ</button>` : ""}`;
  return `<article class="word-card"><div class="word-body"><div class="word-head"><div class="word-title"><h3>${escapeHtml(card.Term)}</h3><span class="word-type">${escapeHtml(card.PartOfSpeech || "word")}</span><span class="pronunciation">${escapeHtml(card.Pronunciation || "")}</span></div><button class="sound" onclick="speakWord(decodeURIComponent('${encodeURIComponent(card.Term)}'))" aria-label="Nghe phát âm">🔊</button></div><div class="definition">${escapeHtml(card.Definition)}</div>${card.Example ? `<p class="example">“${escapeHtml(card.Example)}”</p>` : ""}${card.ExampleMeaning ? `<p class="example-meaning"><strong>Nghĩa câu:</strong> ${escapeHtml(card.ExampleMeaning)}</p>` : ""}${actions ? `<div class="word-actions">${actions}</div>` : ""}</div><img src="${escapeHtml(image)}" alt="${escapeHtml(card.Term)}" onerror="this.src='${DEFAULT_WORD_IMAGE}'"></article>`;
}

async function loadSetDetail() {
  const id = getQueryId();
  if (!id) return showMessage("detail-message", "Thiếu id bộ từ trên URL.", "error");
  try {
    currentSet = await apiGet(`/sets/detail/${id}`);
    const cards = await apiGet(`/sets/detail/${id}/cards`);
    currentSet.cards = cards;
    const user = getCurrentUser();
    isOwner = user && Number(user.UserId) === Number(currentSet.UserId);
    const authActions = isOwner
      ? `<button class="button button-light large" onclick="openCardForm()">＋ Thêm từ</button>`
      : user ? `<button class="button button-light" onclick="cloneCurrentSet()">Sao chép list này</button><button class="button button-light" onclick="saveFavorite()">♡ Lưu yêu thích</button><button class="button button-danger" onclick="openReport()">⚑ Báo cáo</button>`
        : `<button class="button button-light" onclick="requestCloneLogin()">Sao chép list này</button>`;
    const approval = currentSet.ApprovalStatus && currentSet.ApprovalStatus !== "Approved"
      ? `<span class="status pending">${escapeHtml(currentSet.ApprovalStatus)}${currentSet.RejectionReason ? `: ${escapeHtml(currentSet.RejectionReason)}` : ""}</span>` : "";
    document.getElementById("set-hero").innerHTML = `<div class="detail-copy"><span class="pill">${escapeHtml(currentSet.CategoryName || "Tổng hợp")}</span>${approval}<h1>${escapeHtml(currentSet.Title)}</h1><p>${escapeHtml(currentSet.Description || "Bộ từ vựng được xây dựng để bạn luyện tập mỗi ngày.")}</p><div class="detail-stats"><span><strong>${currentSet.cards.length}</strong> từ</span><span><strong>${Number(currentSet.StudyCount || 0).toLocaleString("vi-VN")}</strong> lượt học</span><span>Tạo bởi <strong>${escapeHtml(currentSet.AuthorName)}</strong></span></div></div><div class="detail-actions"><a class="button button-primary large" href="study.html?id=${id}">Học flashcard</a><a class="button button-light large" href="quiz.html?id=${id}">Quiz</a><a class="button button-light large" href="game-matching.html?setId=${id}">Nối từ</a><a class="button button-light large" href="game-sentence-order.html?setId=${id}">Sắp xếp câu</a><button class="button button-light large" onclick="shuffleCards()">Xem ngẫu nhiên</button><div class="export-actions"><button class="button button-light" onclick="downloadSetExport('csv')">CSV</button><button class="button button-light" onclick="downloadSetExport('excel')">Excel</button><button class="button button-light" onclick="downloadSetExport('pdf')">PDF</button></div>${authActions}</div>`;
    document.getElementById("quiz-link").href = `quiz.html?id=${id}`;
    renderCards();
    loadRatings();
    document.getElementById("rating-form").classList.toggle("hidden", !user);
  } catch (error) { showMessage("detail-message", error.message, "error"); }
}

function renderCards() {
  document.getElementById("card-count").textContent = `List có ${currentSet.cards.length} từ`;
  const query = document.getElementById("word-search")?.value.trim().toLowerCase() || "";
  const cards = query ? currentSet.cards.filter((card) =>
    [card.Term, card.Definition, card.Example].some((value) =>
      String(value || "").toLowerCase().includes(query))) : currentSet.cards;
  if (!cards.length) {
    showEmpty(
      document.getElementById("word-list"),
      query ? "Không tìm thấy từ phù hợp." : "Bộ từ này chưa có flashcard."
    );
    return;
  }
  document.getElementById("word-list").innerHTML = cards.map(renderWord).join("");
}
function shuffleCards() { currentSet.cards.sort(() => Math.random() - .5); renderCards(); }
function closeModal() { document.getElementById("modal-root").innerHTML = ""; }
function modal(title, content) { document.getElementById("modal-root").innerHTML = `<div class="modal-backdrop" onclick="if(event.target===this)closeModal()"><section class="modal"><div class="modal-head"><h2>${title}</h2><button onclick="closeModal()">×</button></div>${content}</section></div>`; }
function openCardForm(cardId = 0) {
  const card = currentSet.cards.find((item) => item.CardId === cardId) || {};
  modal(cardId ? "Sửa từ vựng" : "Thêm từ mới", `<form id="card-form" class="form-grid"><label>Từ tiếng Anh<input name="term" value="${escapeHtml(card.Term || "")}" required></label><label>Định nghĩa<input name="definition" value="${escapeHtml(card.Definition || "")}" required></label><div class="two-columns"><label>Phiên âm<input name="pronunciation" value="${escapeHtml(card.Pronunciation || "")}"></label><label>Loại từ<input name="partOfSpeech" value="${escapeHtml(card.PartOfSpeech || "")}"></label></div><label>Ví dụ<textarea name="example">${escapeHtml(card.Example || "")}</textarea></label><label>Nghĩa câu ví dụ<textarea class="example-meaning-field" name="exampleMeaning" placeholder="Ví dụ: Việc luyện tập thường xuyên sẽ cải thiện sự lưu loát của bạn.">${escapeHtml(card.ExampleMeaning || "")}</textarea><small class="form-hint">Dùng để giải thích cả câu trong game Sắp xếp câu.</small></label><label>URL ảnh<input name="imageUrl" value="${escapeHtml(card.ImageUrl || "")}" placeholder="Để trống dùng ảnh mặc định"></label><div id="card-message" class="message hidden"></div><button class="button button-primary">Lưu từ vựng</button></form>`);
  document.getElementById("card-form").onsubmit = (event) => saveCard(event, cardId);
}
async function saveCard(event, cardId) {
  event.preventDefault(); const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());
  if (data.example.trim() && !data.exampleMeaning.trim()) {
    const shouldContinue = confirm(
      "Bạn nên nhập nghĩa câu ví dụ để game sắp xếp câu hiển thị đầy đủ hơn.\n\nVẫn lưu flashcard này?"
    );
    if (!shouldContinue) {
      form.elements.exampleMeaning.focus();
      return;
    }
  }
  try { if (cardId) await apiPut(`/cards/${cardId}`, data); else await apiPost("/cards", { ...data, setId: currentSet.SetId }); closeModal(); window.showToast?.(cardId ? "Đã cập nhật flashcard." : "Đã thêm flashcard.", "success"); loadSetDetail(); }
  catch (error) { showMessage("card-message", error.message, "error"); }
}
async function deleteCard(id) { if (confirm("Xóa từ này?")) try { await apiDelete(`/cards/${id}`); window.showToast?.("Đã xóa flashcard.", "success"); loadSetDetail(); } catch (error) { showMessage("detail-message", error.message, "error"); } }
async function saveFavorite() { try { await apiPost(`/favorites/${currentSet.SetId}`, {}); window.showToast?.("Đã lưu vào yêu thích.", "success"); } catch (error) { showMessage("detail-message", error.message, "error"); } }
function requestCloneLogin() {
  sessionStorage.setItem("flashcards_pending_toast", JSON.stringify({
    message: "Bạn cần đăng nhập để sao chép list.",
    type: "warning"
  }));
  location.href = `login.html?next=${encodeURIComponent(`set-detail.html?id=${currentSet.SetId}`)}`;
}
async function cloneCurrentSet() {
  try {
    const result = await apiPost(`/sets/${currentSet.SetId}/clone`, {});
    queueToast("Đã sao chép list vào tài khoản của bạn.", "success");
    location.href = `set-detail.html?id=${result.newSetId}`;
  } catch (error) {
    window.showToast?.(error.message, "error");
  }
}
function openReport() { modal("Báo cáo nội dung", `<form id="report-form" class="form-grid"><label>Lý do<textarea name="reason" rows="5" required></textarea></label><div id="report-message" class="message hidden"></div><button class="button button-primary">Gửi báo cáo</button></form>`); document.getElementById("report-form").onsubmit = submitReport; }
async function submitReport(event) { event.preventDefault(); try { await apiPost("/reports", { setId: currentSet.SetId, reason: event.currentTarget.reason.value }); closeModal(); window.showToast?.("Đã gửi báo cáo.", "success"); } catch (error) { showMessage("report-message", error.message, "error"); } }

function openCardReport(cardId) {
  modal("Báo lỗi flashcard", `<form id="card-report-form" class="form-grid"><label>Loại lỗi<select name="reasonType"><option value="wrong_definition">Sai nghĩa</option><option value="wrong_pronunciation">Sai phát âm</option><option value="wrong_example">Sai ví dụ</option><option value="wrong_example_meaning">Sai nghĩa ví dụ</option><option value="inappropriate_image">Ảnh không phù hợp</option><option value="spam">Spam</option><option value="other">Khác</option></select></label><label>Mô tả<textarea name="description" rows="4" maxlength="1000"></textarea></label><div id="card-report-message" class="message hidden"></div><button class="button button-primary">Gửi báo lỗi</button></form>`);
  document.getElementById("card-report-form").onsubmit = async (event) => {
    event.preventDefault();
    try {
      await apiPost("/card-reports", { cardId, ...Object.fromEntries(new FormData(event.currentTarget).entries()) });
      closeModal();
      window.showToast?.("Đã gửi báo lỗi flashcard.", "success");
    } catch (error) {
      showMessage("card-report-message", error.message, "error");
    }
  };
}

async function loadRatings() {
  try {
    const data = await apiGet(`/ratings/set/${currentSet.SetId}`);
    document.getElementById("rating-summary").textContent =
      `${Number(data.averageRating).toFixed(1)} / 5 sao · ${data.totalRatings} đánh giá`;
    const user = getCurrentUser();
    document.getElementById("ratings-list").innerHTML = data.ratings.length
      ? data.ratings.map((rating) => `<article class="rating-item"><div><strong>${escapeHtml(rating.FullName)}</strong><span>${"★".repeat(rating.Rating)}${"☆".repeat(5 - rating.Rating)}</span></div><p>${escapeHtml(rating.Comment || "Không có nhận xét.")}</p><small>${formatDate(rating.CreatedAt)}</small>${user && (Number(user.UserId) === Number(rating.UserId) || user.Role === "Admin") ? `<button class="button button-danger small" onclick="deleteRating(${rating.RatingId})">Xóa</button>` : ""}</article>`).join("")
      : `<div class="empty">Chưa có đánh giá nào.</div>`;
  } catch (error) {
    document.getElementById("ratings-list").innerHTML = `<div class="message error">${escapeHtml(error.message)}</div>`;
  }
}

async function deleteRating(ratingId) {
  if (!confirm("Xóa đánh giá này?")) return;
  await apiDelete(`/ratings/${ratingId}`);
  loadRatings();
}

async function downloadSetExport(type) {
  try {
    const token = localStorage.getItem("flashcards_token");
    const response = await fetch(`${API_BASE_URL}/export/set/${currentSet.SetId}/${type}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || "Không thể xuất dữ liệu.");
    }
    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `flashcards-${currentSet.SetId}.${type === "excel" ? "xlsx" : type}`;
    link.click();
    URL.revokeObjectURL(link.href);
  } catch (error) {
    window.showToast?.(error.message, "error");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadSetDetail();
  document.getElementById("word-search")?.addEventListener("input", renderCards);
  document.getElementById("rating-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await apiPost(`/ratings/set/${currentSet.SetId}`, {
        rating: Number(values.rating),
        comment: values.comment
      });
      event.currentTarget.reset();
      window.showToast?.("Đã lưu đánh giá.", "success");
      loadRatings();
    } catch (error) {
      window.showToast?.(error.message, "error");
    }
  });
});
