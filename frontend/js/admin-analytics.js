async function loadAdminAnalytics(){
  if(!requireAdmin())return;
  try{
    const data=await apiGet("/admin/analytics"),s=data.summary;
    document.getElementById("analytics-summary").innerHTML=`
      <article class="stat-card"><span>Users</span><strong>${s.TotalUsers}</strong></article>
      <article class="stat-card"><span>Sets</span><strong>${s.TotalSets}</strong></article>
      <article class="stat-card"><span>Flashcards</span><strong>${s.TotalCards}</strong></article>
      <article class="stat-card"><span>Pending</span><strong>${Number(s.PendingSets||0)+Number(s.PendingSetReports||0)+Number(s.PendingCardReports||0)}</strong></article>`;
    if(window.Chart)new Chart(document.getElementById("admin-activity-chart"),{type:"line",data:{labels:data.daily.map(x=>String(x.ActivityDate).slice(5)),datasets:[{label:"Users/day",data:data.daily.map(x=>x.NewUsers),borderColor:"#2563eb"},{label:"Sets/day",data:data.daily.map(x=>x.NewSets),borderColor:"#16a34a"},{label:"Cards/day",data:data.daily.map(x=>x.NewCards),borderColor:"#f59e0b"}]},options:{responsive:true,maintainAspectRatio:false}});
    document.getElementById("top-sets").innerHTML=data.topSets.length?data.topSets.map(x=>`<div class="data-row"><span><strong>${escapeHtml(x.Title)}</strong><br><small>${escapeHtml(x.AuthorName||"Unknown")}</small></span><strong>${x.StudyCount} luot hoc</strong></div>`).join(""):`<div class="empty">Chua co du lieu.</div>`;
    document.getElementById("top-users").innerHTML=data.topUsers.length?data.topUsers.map(x=>`<div class="data-row"><span><strong>${escapeHtml(x.FullName)}</strong><br><small>${escapeHtml(x.Email)}</small></span><strong>${x.TotalPoints} diem</strong></div>`).join(""):`<div class="empty">Chua co du lieu.</div>`;
  }catch(error){window.showToast?.(error,"error")}
}
document.addEventListener("DOMContentLoaded",loadAdminAnalytics);