(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.APP_CONFIG || {};
  const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const client = configured && window.supabase
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  let sessionMember = null;

  function message(id, text, error=false) {
    const el = $(id); if (!el) return;
    el.textContent = text; el.classList.toggle("error", error);
  }
  function escapeHtml(s="") {
    return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function needConfig() {
    if (!client) {
      message("joinMessage", "아직 데이터베이스 연결 설정이 완료되지 않았어요. config.js에 Supabase URL과 anon key를 입력해 주세요.", true);
      return false;
    }
    return true;
  }

  async function loadTeams() {
    if (!client) return;
    const className = $("className").value.trim();
    const select = $("teamName");
    select.innerHTML = '<option value="">모둠 선택</option>';
    if (!className) return;
    const {data, error} = await client.from("dubu_teams")
      .select("id,team_name,class_id,dubu_classes!inner(class_name)")
      .eq("dubu_classes.class_name", className).order("team_name");
    if (error) { message("joinMessage", "모둠을 불러오지 못했어요. 학급 이름을 확인해 주세요.", true); return; }
    (data || []).forEach(t => {
      const opt = document.createElement("option"); opt.value = t.id; opt.textContent = t.team_name; select.appendChild(opt);
    });
    if (!data?.length) message("joinMessage", "해당 학급의 모둠이 아직 등록되지 않았어요. 선생님께 문의해 주세요.", true);
  }

  async function join(e) {
    e.preventDefault(); if (!needConfig()) return;
    message("joinMessage", "학급을 등록하고 있어요…");
    const {data: auth, error: authError} = await client.auth.signInAnonymously();
    if (authError) { message("joinMessage", "학생 접속을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.", true); return; }
    const {data, error} = await client.rpc("dubu_student_join", {
      p_class_name: $("className").value.trim(),
      p_team_id: $("teamName").value,
      p_join_code: $("joinCode").value.trim(),
      p_student_alias: $("studentAlias").value.trim()
    });
    if (error) { message("joinMessage", "등록에 실패했어요. 학급 이름, 모둠, 접속 코드를 확인해 주세요.", true); return; }
    sessionMember = data;
    $("workspace").hidden = false;
    $("welcomeTitle").textContent = `${$("studentAlias").value.trim()} 님의 ${$("teamName").selectedOptions[0]?.textContent || ""} 탐구`;
    $("joinPanel").classList.add("joined");
    message("joinMessage", "등록 완료! 아래에서 우리 모둠의 탐구를 시작하세요.");
    await loadMyWork(); await loadGallery();
    $("workspace").scrollIntoView({behavior:"smooth", block:"start"});
  }

  async function loadMyWork() {
    if (!client || !sessionMember) return;
    const {data} = await client.from("dubu_works").select("*")
      .eq("team_id", sessionMember.team_id).order("updated_at", {ascending:false}).limit(1).maybeSingle();
    if (data) { $("workTitle").value = data.title || ""; $("workContent").value = data.content || ""; }
  }
  async function saveWork(status) {
    if (!client || !sessionMember) { message("workMessage", "먼저 학급 등록을 완료해 주세요.", true); return; }
    const title = $("workTitle").value.trim(), content = $("workContent").value.trim();
    if (!title || !content) { message("workMessage", "탐구 주제와 내용을 모두 입력해 주세요.", true); return; }
    const {data: existing} = await client.from("dubu_works").select("id")
      .eq("team_id", sessionMember.team_id).maybeSingle();
    const payload = {class_id:sessionMember.class_id, team_id:sessionMember.team_id,
      title, content, status, updated_at:new Date().toISOString()};
    const result = existing?.id
      ? await client.from("dubu_works").update(payload).eq("id", existing.id).select().single()
      : await client.from("dubu_works").insert(payload).select().single();
    if (result.error) { message("workMessage", "저장하지 못했어요. 인터넷 연결을 확인해 주세요.", true); return; }
    message("workMessage", status === "submitted" ? "제출이 완료되었어요!" : "임시 저장했어요.");
    await loadGallery();
  }
  async function loadGallery() {
    if (!client) return;
    const {data, error} = await client.from("dubu_works")
      .select("id,title,content,status,updated_at,dubu_teams(team_name),dubu_classes(class_name)")
      .eq("status","submitted").order("updated_at",{ascending:false}).limit(60);
    if (error) return;
    $("galleryList").innerHTML = data?.length ? data.map(w => `
      <article class="work-card"><span class="work-meta">${escapeHtml(w.dubu_classes?.class_name || "")} · ${escapeHtml(w.dubu_teams?.team_name || "")}</span>
      <h3>${escapeHtml(w.title)}</h3><p>${escapeHtml(w.content).slice(0,180)}${w.content.length>180?"…":""}</p></article>`).join("")
      : '<p class="muted">아직 공개된 탐구 결과가 없습니다.</p>';
  }
  $("className").addEventListener("change", loadTeams);
  $("joinForm").addEventListener("submit", join);
  $("workForm").addEventListener("submit", e => {e.preventDefault(); saveWork("submitted");});
  $("saveDraft").addEventListener("click", () => saveWork("draft"));
  if (!client) message("joinMessage", "시작 전 확인: config.js에 Supabase 연결 정보를 입력해야 학생 등록과 저장 기능이 작동합니다.");
  loadGallery();
})();