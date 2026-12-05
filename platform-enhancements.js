
/* 두부쌤 진로 탐색 플랫폼 v2 enhancement layer.
   기존 수업 화면/라우팅은 보존하고 독립 기능을 추가합니다. */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bridge = () => window.DUBU_PLATFORM_BRIDGE || {};
  const client = () => bridge().getClient?.();
  const isTeacher = () => !!bridge().isTeacher?.();
  const CLASS_NAMES = ['1반','2반','3반','4반','5반','6반'];
  const style = document.createElement('style');
  style.textContent = `
  #dubuClassJoinFab{position:fixed;right:18px;bottom:92px;z-index:70;border:0;border-radius:999px;background:#4f46e5;color:white;padding:10px 16px;box-shadow:0 8px 24px #312e8150;font-weight:800}
  #dubuClassJoinPanel{position:fixed;right:16px;bottom:148px;z-index:71;width:min(390px,calc(100vw - 32px));max-height:72vh;overflow:auto;background:white;border:1px solid #e2e8f0;border-radius:22px;box-shadow:0 20px 60px #0f172a30;padding:16px}
  #dubuClassJoinPanel[hidden]{display:none}
  .dubu-v2-card{background:white;border:1px solid #e2e8f0;border-radius:18px;padding:16px}
  .dubu-v2-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
  .dubu-v2-kpi{background:#f8fafc;border-radius:14px;padding:12px}
  .dubu-v2-kpi b{display:block;font-size:24px;color:#312e81}
  .dubu-v2-btn{border:0;border-radius:10px;padding:9px 12px;background:#4f46e5;color:white;font-weight:700;cursor:pointer}
  .dubu-v2-muted{font-size:12px;color:#64748b}
  .dubu-v2-progress{height:8px;background:#e2e8f0;border-radius:9px;overflow:hidden}.dubu-v2-progress>i{display:block;height:100%;background:#6366f1}
  `;
  document.head.appendChild(style);

  // AI 멘토 기능은 제외하고 학급 참여 등록만 독립 패널로 제공합니다.
  function installClassJoin() {
    if ($('#dubuClassJoinFab')) return;
    const fab=document.createElement('button'); fab.id='dubuClassJoinFab'; fab.textContent='🏫 학급 참여 등록';
    const panel=document.createElement('section'); panel.id='dubuClassJoinPanel'; panel.hidden=true;
    panel.innerHTML=`
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
        <div><b style="font-size:18px">두부쌤 진로 탐색 교실</b><div class="dubu-v2-muted">선생님이 안내한 학급 접속 코드를 입력하세요.</div></div>
        <button id="dubuClassJoinClose" aria-label="닫기" style="margin-left:auto;border:0;background:#f1f5f9;border-radius:9px;padding:7px">✕</button>
      </div>
      <div class="dubu-v2-card">
        <b>학급 참여 등록</b>
        <p class="dubu-v2-muted">별칭(닉네임)만 사용하세요. 실명이나 연락처 등 개인정보는 입력하지 마세요.</p>
        <select id="dubuJoinClass" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin:6px 0"><option value="">학급 선택</option>${CLASS_NAMES.map(x=>`<option>${x}</option>`).join('')}</select>
        <input id="dubuJoinAlias" maxlength="30" placeholder="별칭(닉네임)" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin:4px 0">
        <input id="dubuJoinCode" type="password" autocomplete="off" placeholder="학급 접속 코드" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin:4px 0">
        <button id="dubuJoinBtn" class="dubu-v2-btn" style="width:100%;margin-top:6px;background:#0f766e">학급 등록</button>
        <div id="dubuJoinStatus" class="dubu-v2-muted" style="margin-top:6px"></div>
      </div>`;
    document.body.append(fab,panel);
    fab.onclick=()=>panel.hidden=!panel.hidden;
    $('#dubuClassJoinClose').onclick=()=>panel.hidden=true;
    $('#dubuJoinBtn').onclick=joinClass;
  }

  async function joinClass(){
    const c=client(), status=$('#dubuJoinStatus'), class_name=$('#dubuJoinClass').value, join_code=$('#dubuJoinCode').value, student_alias=$('#dubuJoinAlias').value.trim();
    if(!c){status.textContent='데이터베이스 연결을 확인해 주세요.';return;}
    if(!class_name||join_code.length<6){status.textContent='학급과 접속 코드(6자 이상)를 입력해 주세요.';return;}
    const btn=$('#dubuJoinBtn');btn.disabled=true;btn.textContent='등록 중…';
    try{
      let {data:{session}}=await c.auth.getSession();
      if(!session){const {data,error}=await c.auth.signInAnonymously();if(error)throw error;session=data.session;}
      const {data,error}=await c.functions.invoke('join-class',{body:{class_name,join_code,student_alias}});
      if(error)throw error;
      localStorage.setItem('dubu_v2_class_id',data.class_id);
      localStorage.setItem('dubu_v2_class_name',class_name);
      status.textContent=class_name+' 학급 등록이 완료되었습니다. 진로 탐색 활동을 시작해 보세요.';
      $('#dubuJoinCode').value='';
      await saveStudentProgress();
    }catch(e){status.textContent='등록 실패: '+(e.message||e);}
    finally{btn.disabled=false;btn.textContent='학급 등록';}
  }
  async function saveStudentProgress(){
    const c=client(); if(!c)return;
    const class_id=localStorage.getItem('dubu_v2_class_id'); if(!class_id)return;
    const {data:{user}}=await c.auth.getUser(); if(!user)return;
    const stats=collectLocalProgress();
    const progress=Math.min(100,Math.round((stats.groups?stats.completed/stats.groups:0)*100));
    const {error}=await c.from('dubu_class_progress').upsert({
      class_id,activity_key:'career_exploration',student_id:user.id,
      payload:{groups:stats.groups,completed:stats.completed,participantCount:stats.participants},
      progress_percent:progress,completed:progress>=100,updated_at:new Date().toISOString()
    },{onConflict:'class_id,activity_key,student_id'});
    if(error) console.warn('progress sync:',error.message);
  }
  function collectLocalProgress(){
    const state=bridge().getState?.()||{};
    const groups=Array.isArray(state.groups)?state.groups:[];
    const students=new Set(), classes=new Set(), done=[];
    groups.forEach(g=>{
      const cls=g.className||g.class_name||g.class||'미분류';
      classes.add(cls);
      const members=Array.isArray(g.members)?g.members:[];
      members.forEach(m=>students.add(m.studentId||m.name||JSON.stringify(m)));
      if(g.completed||g.status==='completed') done.push(g);
    });
    return {groups:groups.length,classes:classes.size,participants:students.size,completed:done.length};
  }


  function installAchievementCenter(){
    const home=$('#view-home'); if(!home || $('#dubuAchievementCenter')) return;
    const card=document.createElement('section');card.id='dubuAchievementCenter';card.className='dubu-v2-card';
    card.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <div><h3 style="font-size:20px;font-weight:900">🏅 나의 진로 탐험 성취</h3><p class="dubu-v2-muted">활동을 완료할수록 탐험 레벨과 배지가 쌓여요.</p></div>
      <div id="dubuAchievementLevel" style="font-weight:900;color:#4338ca;background:#eef2ff;padding:8px 12px;border-radius:12px">Lv.1 새싹 탐험가</div></div>
      <div class="dubu-v2-grid" style="margin-top:12px">
      <div class="dubu-v2-kpi"><b id="dubuAchievementPoints">0P</b><span>탐험 포인트</span></div>
      <div class="dubu-v2-kpi"><b id="dubuAchievementTasks">0/4</b><span>성취 미션</span></div>
      </div><div id="dubuAchievementBadges" class="dubu-v2-grid" style="margin-top:10px"></div>
      <p class="dubu-v2-muted" style="margin-top:8px">성취 기록은 현재 기기에 우선 저장됩니다. 학급 계정 연동 후 개인별 클라우드 기록으로 확장됩니다.</p>`;
    const marker=home.querySelector(':scope > *:first-child'); if(marker)marker.after(card);else home.prepend(card);
    renderAchievements();
  }
  function renderAchievements(){
    const stats=collectLocalProgress();
    const milestones=[
      {id:'start',name:'첫 발걸음',desc:'첫 모둠 활동 시작',ok:stats.groups>=1,pts:10,ico:'🌱'},
      {id:'team',name:'협력 탐험가',desc:'모둠 활동 3개 이상',ok:stats.groups>=3,pts:20,ico:'🤝'},
      {id:'finish',name:'미션 완주',desc:'완료 활동 1개 이상',ok:stats.completed>=1,pts:30,ico:'🏁'},
      {id:'explore',name:'진로 개척자',desc:'참여 인원 3명 이상',ok:stats.participants>=3,pts:40,ico:'🚀'}
    ];
    const earned=milestones.filter(x=>x.ok),points=earned.reduce((a,x)=>a+x.pts,0),level=1+Math.floor(points/40);
    const names=['새싹 탐험가','호기심 탐험가','협력 탐험가','진로 개척자','꿈 설계자'];
    const lv=$('#dubuAchievementLevel');if(lv)lv.textContent=`Lv.${level} ${names[Math.min(level-1,names.length-1)]}`;
    const pt=$('#dubuAchievementPoints');if(pt)pt.textContent=points+'P';
    const ts=$('#dubuAchievementTasks');if(ts)ts.textContent=earned.length+'/4';
    const b=$('#dubuAchievementBadges');if(b)b.innerHTML=milestones.map(x=>`<div class="dubu-v2-kpi" style="opacity:${x.ok?1:.48}"><div style="font-size:24px">${x.ok?x.ico:'🔒'}</div><b style="font-size:14px">${esc(x.name)}</b><div class="dubu-v2-muted">${esc(x.desc)}</div><div class="dubu-v2-muted">${x.ok?'획득 완료':'도전 중'} · ${x.pts}P</div></div>`).join('');
    try{localStorage.setItem('dubu_v2_achievements',JSON.stringify({points,level,earned:earned.map(x=>x.id),updated_at:new Date().toISOString()}));}catch(_){}
  }

  function installTeacherBoard(){
    const body=$('#teacherDashboardBody');
    if(!body || $('#dubuV2TeacherBoard')) return;
    const section=document.createElement('section');
    section.id='dubuV2TeacherBoard'; section.className='dubu-v2-card space-y-4';
    section.innerHTML=`
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div><h3 style="font-size:20px;font-weight:900">📊 6개 학급 통합 수업 현황판</h3><p class="dubu-v2-muted">학급별 진척·성취·최근 저장 상태를 한 화면에서 확인합니다.</p></div>
        <button id="dubuV2Refresh" class="dubu-v2-btn">새로고침</button>
      </div>
      <div id="dubuV2Kpis" class="dubu-v2-grid"></div>
      <div id="dubuV2Classes" class="dubu-v2-grid"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button id="dubuV2Report" class="dubu-v2-btn">📄 수업 보고서 다운로드</button>
        <button id="dubuV2Backup" class="dubu-v2-btn" style="background:#0f766e">🛟 지금 백업</button>
      </div>
      <div class="dubu-v2-card" style="border:1px solid #fecaca;background:#fff7f7">
        <h4 style="font-weight:900;color:#991b1b">🧹 학급·모둠 데이터 초기화 (교사 전용)</h4>
        <p class="dubu-v2-muted" style="margin:5px 0 10px">선택 학급 또는 6개 학급 전체의 학생 등록, 활동 진척, 모둠 예시 기록, 평가 기록을 초기화합니다. 실제 삭제 전에 JSON 백업을 먼저 받습니다.</p>
        <div class="dubu-v2-grid">
          <select id="dubuResetClass" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px"><option value="">전체 6개 학급</option>${CLASS_NAMES.map(x=>`<option value="${x}">${x}</option>`).join('')}</select>
          <select id="dubuResetMode" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px"><option value="demo">초기화 후 예시 데이터 다시 넣기</option><option value="empty">완전히 비우기</option></select>
        </div>
        <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13px"><input id="dubuResetConfirm" type="checkbox"> 삭제 범위와 대상 학급을 확인했습니다.</label>
        <button id="dubuV2Reset" class="dubu-v2-btn" style="margin-top:9px;background:#b91c1c">선택 범위 초기화 실행</button>
        <p id="dubuResetStatus" class="dubu-v2-muted" style="margin-top:7px">초기화는 교사 인증 및 서버 권한 검증을 통과해야 실행됩니다.</p>
      </div>
      <div class="dubu-v2-card" style="background:#f8fafc">
        <h4 style="font-weight:900;margin-bottom:8px">📝 교사 평가 및 피드백 기록</h4>
        <div class="dubu-v2-grid">
          <select id="dubuEvalClass" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px">${CLASS_NAMES.map(x=>`<option>${x}</option>`).join('')}</select>
          <select id="dubuEvalScore" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px"><option value="5">매우 우수 (5)</option><option value="4">우수 (4)</option><option value="3" selected>보통 (3)</option><option value="2">보완 필요 (2)</option><option value="1">추가 지도 필요 (1)</option></select>
        </div>
        <textarea id="dubuEvalSummary" rows="2" placeholder="수업 종합 평가" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px"></textarea>
        <textarea id="dubuEvalStrengths" rows="2" placeholder="잘한 점 및 학생 성취" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px"></textarea>
        <textarea id="dubuEvalNext" rows="2" placeholder="다음 차시 지도 및 보완 계획" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px"></textarea>
        <button id="dubuEvalSave" class="dubu-v2-btn" style="margin-top:8px;background:#0f766e">평가 저장</button>
        <span id="dubuEvalStatus" class="dubu-v2-muted" style="margin-left:8px"></span>
      </div>
      <p id="dubuV2Status" class="dubu-v2-muted">현황 데이터 연결 대기 중</p>`;
    const first=body.firstElementChild;
    if(first) body.insertBefore(section,first.nextSibling); else body.append(section);
    $('#dubuV2Refresh').onclick=loadTeacherBoard;
    $('#dubuV2Report').onclick=downloadReport;
    $('#dubuV2Backup').onclick=backupState;
    $('#dubuEvalSave').onclick=saveTeacherEvaluation;
    $('#dubuV2Reset').onclick=resetClassData;
    loadTeacherBoard();
  }

  async function loadTeacherBoard(){
    if(!isTeacher()) return;
    const c=client(), status=$('#dubuV2Status');
    const fallback=collectLocalProgress();
    let classRows=[];
    if(c){
      try{
        const {data,error}=await c.from('dubu_class_dashboard').select('*').order('class_name');
        if(error) throw error;
        classRows=data||[];
      }catch(e){status.textContent='DB 현황판 테이블 미설치 또는 권한 오류: '+(e.message||e);}
    }
    const total=classRows.reduce((a,r)=>a+(r.participant_count||0),0);
    $('#dubuV2Kpis').innerHTML=`
      <div class="dubu-v2-kpi"><b>${classRows.length}</b><span>운영 학급</span></div>
      <div class="dubu-v2-kpi"><b>${total}</b><span>참여 학생</span></div>
      <div class="dubu-v2-kpi"><b>${classRows.reduce((a,r)=>a+(r.group_count||0),0)}</b><span>모둠</span></div>
      <div class="dubu-v2-kpi"><b>${classRows.reduce((a,r)=>a+(r.completed_count||0),0)}</b><span>완료 활동</span></div>`;
    $('#dubuV2Classes').innerHTML=(classRows.length?classRows:CLASS_NAMES.map(class_name=>({class_name,participant_count:0,group_count:0,completed_count:0,updated_at:null}))).map(r=>{
      const p=Math.min(100,Number(r.progress_percent||0));
      return `<article class="dubu-v2-kpi"><b style="font-size:16px">${esc(r.class_name)}</b>${r.has_demo_data?'<span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:99px;background:#fef3c7;color:#92400e;font-size:10px">예시 데이터 포함</span>':''}<p class="dubu-v2-muted">학생 ${r.participant_count||0}명 · 모둠 ${r.group_count||0}개</p><p class="dubu-v2-muted">완료 활동 ${r.completed_count||0}개</p><div class="dubu-v2-progress"><i style="width:${p}%"></i></div><p class="dubu-v2-muted">${p}% · ${r.updated_at?new Date(r.updated_at).toLocaleString('ko-KR'):'아직 동기화된 기록 없음'}</p></article>`;
    }).join('');
    if(status && classRows.length) status.textContent='Supabase 학급별 현황 데이터를 불러왔습니다. 예시 데이터는 [예시]로 표시됩니다.';
  }

  async function resetClassData(){
    const c=client(), status=$('#dubuResetStatus'), btn=$('#dubuV2Reset');
    if(!c || !isTeacher()){status.textContent='교사 인증이 확인되지 않아 초기화를 중단했습니다.';return;}
    if(!$('#dubuResetConfirm').checked){status.textContent='확인 체크를 먼저 선택해 주세요.';return;}
    const className=$('#dubuResetClass').value || null;
    const mode=$('#dubuResetMode').value;
    const scope=className || '전체 6개 학급';
    const phrase=className ? `초기화 ${className}` : '전체 초기화';
    const typed=prompt(`주의: ${scope}의 학생 등록·모둠/활동 진행·평가 기록이 삭제됩니다.
복구할 수 없습니다.

실행하려면 아래 문구를 그대로 입력하세요.
${phrase}`);
    if(typed!==phrase){status.textContent='확인 문구가 일치하지 않아 취소했습니다.';return;}
    btn.disabled=true;btn.textContent='백업 및 초기화 중…';
    try{
      await backupState();
      const {data,error}=await c.rpc('dubu_teacher_reset_classroom',{p_class_name:className,p_seed_demo:mode==='demo'});
      if(error)throw error;
      status.textContent=`초기화 완료: ${scope}. ${mode==='demo'?'검증용 예시 데이터가 다시 등록되었습니다.':'데이터를 비웠습니다.'}`;
      $('#dubuResetConfirm').checked=false;
      await loadTeacherBoard();
      bridge().toast?.('학급 데이터 초기화가 완료되었습니다.','success');
    }catch(e){status.textContent='초기화 실패: '+(e.message||e)+' · SQL 적용과 교사 허용 목록을 확인하세요.';}
    finally{btn.disabled=false;btn.textContent='선택 범위 초기화 실행';}
  }

  async function backupState(){
    const c=client(), state=bridge().getState?.()||{};
    const snapshot={created_at:new Date().toISOString(),schema_version:2,app_state:state};
    const blob=new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`dubu-platform-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);
    try{if(c&&isTeacher()){const {data:{user}}=await c.auth.getUser();await c.from('dubu_platform_backups').insert({created_by:user.id,backup_json:snapshot});}}catch(_){}
    bridge().toast?.('현재 브라우저 상태를 JSON으로 백업했습니다. 다운로드 파일을 안전한 위치에 보관하세요.','success');
    return snapshot;
  }

  async function saveTeacherEvaluation(){
    const c=client(), status=$('#dubuEvalStatus');
    if(!c||!isTeacher()){status.textContent='교사 인증 세션이 필요합니다.';return;}
    try{
      const cls=$('#dubuEvalClass').value;
      const {data:classRow,error:classErr}=await c.from('dubu_classes').select('id').eq('class_name',cls).single();
      if(classErr||!classRow)throw classErr||new Error('학급을 찾을 수 없습니다.');
      const {data:{user}}=await c.auth.getUser();
      const payload={class_id:classRow.id,evaluator_id:user.id,score:Number($('#dubuEvalScore').value),summary:$('#dubuEvalSummary').value.trim(),strengths:$('#dubuEvalStrengths').value.trim(),next_steps:$('#dubuEvalNext').value.trim()};
      const {error}=await c.from('dubu_class_evaluations').insert(payload);
      if(error)throw error;
      status.textContent='평가를 안전하게 저장했습니다.';
      $('#dubuEvalSummary').value='';$('#dubuEvalStrengths').value='';$('#dubuEvalNext').value='';
    }catch(e){status.textContent='저장 실패: '+(e.message||e);}
  }
  async function downloadReport(){
    const c=client(); let rows=[], evaluations=[];
    try{if(c){
      const {data,error}=await c.from('dubu_class_dashboard').select('*').order('class_name');if(error)throw error;rows=data||[];
      const {data:ev,error:evErr}=await c.from('dubu_class_evaluations').select('score,summary,strengths,next_steps,created_at,class_id,dubu_classes(class_name)').order('created_at',{ascending:false});
      if(!evErr)evaluations=ev||[];
    }}catch(e){bridge().toast?.('보고서 데이터 조회 실패: '+e.message,'error');return;}
    const date=new Date().toLocaleString('ko-KR');
    const lines=[['학급','참여 학생','모둠 수','완료 활동','진척률(%)','최근 갱신','최근 평가 점수','종합 평가','잘한 점','다음 지도 계획']];
    rows.forEach(r=>{
      const ev=evaluations.find(x=>x.class_id===r.class_id);
      lines.push([r.class_name,r.participant_count,r.group_count,r.completed_count,r.progress_percent,r.updated_at,ev?.score,ev?.summary,ev?.strengths,ev?.next_steps]);
    });
    const csv='\uFEFF'+lines.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='진로탐색_학급별_수업보고서.csv';a.click();URL.revokeObjectURL(a.href);
    bridge().toast?.(`보고서를 생성했습니다. (${date})`,'success');
  }

  // IndexedDB snapshot: browser crash/reload recovery, independent of the legacy autosave.
  const DB='dubu-platform-recovery-v2', STORE='snapshots';
  function openRecoveryDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id',autoIncrement:true});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
  async function saveRecoverySnapshot(){
    try{const db=await openRecoveryDb(),tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).add({saved_at:new Date().toISOString(),state:bridge().getState?.()||{}});tx.oncomplete=()=>db.close();}catch(_){}
  }
  async function recoverSnapshot(){
    try{const db=await openRecoveryDb(),tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).getAll();req.onsuccess=()=>{const rows=req.result||[];db.close();if(rows.length){const latest=rows[rows.length-1];const age=Date.now()-new Date(latest.saved_at).getTime();if(age<7*86400000 && confirm('이 기기에 남아 있는 마지막 자동 복구본이 있습니다. 현재 화면의 기존 내용을 덮어쓰지 않고 복구 파일로 다운로드할까요?')){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(latest.state,null,2)],{type:'application/json'}));a.download='dubu-recovery.json';a.click();URL.revokeObjectURL(a.href);}}};}catch(_){}
  }

  function init(){
    installClassJoin();
    installAchievementCenter();
    if(location.pathname.endsWith('teacher.html') || $('#teacherDashboardBody')) installTeacherBoard();
    setInterval(()=>{
      saveRecoverySnapshot();
      if(localStorage.getItem('dubu_v2_class_id')) saveStudentProgress();
      if(isTeacher()){
        loadTeacherBoard();
        const c=client();
        if(c && !window.__dubuV2RealtimeChannel){
          try{window.__dubuV2RealtimeChannel=c.channel('dubu-v2-dashboard').on('postgres_changes',{event:'*',schema:'public',table:'dubu_class_progress'},()=>loadTeacherBoard()).subscribe();}catch(_){}
        }
      }
    },15000);
    recoverSnapshot();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
