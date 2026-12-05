(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const db = ready && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY) : null;
  let selectedClass = null;
  const say = (id,t,err=false) => {const e=$(id);e.textContent=t;e.classList.toggle("error",err);};
  const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!db) return say("loginMessage","config.js의 Supabase 설정을 먼저 완료해 주세요.",true);
    const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});
    if(error) return say("loginMessage","로그인에 실패했어요. 교사 계정과 비밀번호를 확인해 주세요.",true);
    const {data:user}=await db.auth.getUser();
    const {data:teacher}=await db.from("dubu_teachers").select("user_id").eq("user_id",user.user.id).maybeSingle();
    if(!teacher){await db.auth.signOut();return say("loginMessage","이 계정은 교사 권한이 등록되어 있지 않습니다.",true);}
    $("loginPanel").hidden=true; $("adminPanel").hidden=false; await loadClasses();
  });
  $("logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
  $("classForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const {data:created,error}=await db.from("dubu_classes").insert({class_name:$("newClassName").value.trim()}).select("id").single();
    if(error)return alert("학급을 만들지 못했어요. 학급 이름이 중복인지 확인해 주세요.");
    const {error:secretError}=await db.rpc("dubu_set_class_code", {
      p_class_id: created.id, p_join_code: $("newJoinCode").value.trim()
    });
    if(secretError){
  await db.from("dubu_classes").delete().eq("id",created.id);
  return alert(
    "접속 코드 저장 오류:\n" +
    secretError.message
  );
}
    $("classForm").reset(); await loadClasses();
  });
  async function loadClasses(){
    const {data,error}=await db.from("dubu_classes").select("id,class_name,created_at").order("class_name");
    if(error){$("classList").textContent="학급 정보를 불러오지 못했습니다.";return;}
    $("classList").innerHTML=(data||[]).map(c=>`<div class="admin-row"><div><b>${esc(c.class_name)}</b><small>학급 ID: ${esc(c.id)}</small></div><button class="small-btn" data-class="${c.id}" data-name="${esc(c.class_name)}">선택·모둠 관리</button></div>`).join("")||"등록된 학급이 없습니다.";
    $("classList").querySelectorAll("[data-class]").forEach(b=>b.addEventListener("click",()=>selectClass(b.dataset.class,b.dataset.name)));
  }
  async function selectClass(id,name){
    selectedClass=id;
    const {data:teams}=await db.from("dubu_teams").select("id,team_name").eq("class_id",id).order("team_name");
    $("memberList").innerHTML=`<div class="admin-row"><b>${esc(name)} 모둠 추가</b><form id="teamForm" class="inline-form"><input id="teamInput" placeholder="예: 1모둠" required><button class="small-btn">추가</button></form></div>`+
      (teams||[]).map(t=>`<div class="admin-row"><span>${esc(t.team_name)}</span><button class="small-btn danger" data-delete-team="${t.id}">모둠 삭제</button></div>`).join("");
    $("teamForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await db.from("dubu_teams").insert({class_id:id,team_name:$("teamInput").value.trim()});if(error)alert("모둠 추가에 실패했습니다.");await selectClass(id,name);});
    $("memberList").querySelectorAll("[data-delete-team]").forEach(b=>b.addEventListener("click",async()=>{if(confirm("이 모둠을 삭제할까요? 관련 탐구 결과도 삭제될 수 있습니다.")){await db.from("dubu_teams").delete().eq("id",b.dataset.deleteTeam);await selectClass(id,name);}}));
    const {data:members}=await db.from("dubu_members").select("student_alias,created_at,dubu_teams!inner(team_name)").eq("class_id",id).order("created_at",{ascending:false});
    const memberHtml=(members||[]).map(m=>`<tr><td>${esc(m.dubu_teams?.team_name)}</td><td>${esc(m.student_alias)}</td><td>${new Date(m.created_at).toLocaleString("ko-KR")}</td></tr>`).join("");
    $("memberList").innerHTML+=`<h3>참여 학생</h3><div class="table-wrap"><table><thead><tr><th>모둠</th><th>별명</th><th>등록 시각</th></tr></thead><tbody>${memberHtml||'<tr><td colspan="3">아직 참여 학생이 없습니다.</td></tr>'}</tbody></table></div>`;
    const {data:works}=await db.from("dubu_works").select("id,title,status,updated_at,dubu_teams(team_name)").eq("class_id",id).order("updated_at",{ascending:false});
    $("workList").innerHTML=(works||[]).map(w=>`<article class="admin-work"><div><b>${esc(w.title)}</b><small>${esc(w.dubu_teams?.team_name)} · ${w.status==="submitted"?"제출":"임시 저장"}</small></div><button class="small-btn danger" data-del-work="${w.id}">삭제</button></article>`).join("")||"이 학급의 결과물이 없습니다.";
    $("workList").querySelectorAll("[data-del-work]").forEach(b=>b.addEventListener("click",async()=>{if(confirm("이 결과물을 삭제할까요?")){await db.from("dubu_works").delete().eq("id",b.dataset.delWork);await selectClass(id,name);}}));
  }
  if(!db)say("loginMessage","config.js에 Supabase 연결 정보를 입력한 뒤 교사 계정을 사용하세요.",true);
})();
