/* 두부쌤 진로 탐색 플랫폼 v5 안정화 및 확장 레이어 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const bridge = () => window.DUBU_PLATFORM_BRIDGE || {};
  const client = () => {
    if (typeof window.getOrCreateDubuSupabaseClient === 'function') {
      const created = window.getOrCreateDubuSupabaseClient();
      if (created) return created;
    }
    return bridge().getClient?.() || window.dubuDb || null;
  };
  const isTeacher = () => !!bridge().isTeacher?.();
  const teacherUid = () => String(window.DUBU_TEACHER_UID || '71fd9c3e-5c16-4374-b299-0b092f4c8243').trim();
  const thinkerbellUrl = () => String(window.DUBU_THINKERBELL_URL || 'https://sites.google.com/view/tofu1/%ED%99%88');
  const CLASS_NAMES = ['1반', '2반', '3반', '4반', '5반', '6반'];

  const style = document.createElement('style');
  style.id = 'dubuV5EnhancementStyle';
  style.textContent = `
    #dubuMentorFab {
      position: fixed;
      right: 18px;
      bottom: 84px;
      z-index: 65;
      border: 0;
      border-radius: 999px;
      background: linear-gradient(135deg, #4f46e5, #7c3aed);
      color: #ffffff;
      padding: 10px 16px;
      box-shadow: 0 10px 25px rgba(49, 46, 129, 0.35);
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }
    #dubuMentorFab:hover {
      transform: translateY(-2px);
      box-shadow: 0 14px 28px rgba(49, 46, 129, 0.45);
    }
    #dubuMentorPanel {
      position: fixed;
      right: 16px;
      bottom: 138px;
      z-index: 66;
      width: min(400px, calc(100vw - 32px));
      max-height: 74vh;
      overflow: auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 22px;
      box-shadow: 0 22px 60px rgba(15, 23, 42, 0.25);
      padding: 16px;
    }
    #dubuMentorPanel[hidden] {
      display: none;
    }
    .dubu-v2-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      padding: 16px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }
    .dubu-v2-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
    }
    .dubu-v2-kpi {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 12px;
    }
    .dubu-v2-kpi b {
      display: block;
      font-size: 22px;
      color: #312e81;
      font-weight: 900;
    }
    .dubu-v2-btn {
      border: 0;
      border-radius: 10px;
      padding: 9px 12px;
      background: #4f46e5;
      color: #ffffff;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      transition: opacity 0.15s ease, background-color 0.15s ease;
    }
    .dubu-v2-btn:hover {
      opacity: 0.94;
    }
    .dubu-v2-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .dubu-v2-muted {
      font-size: 12px;
      color: #64748b;
      line-height: 1.45;
    }
    .dubu-v2-progress {
      height: 8px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
      margin-top: 6px;
    }
    .dubu-v2-progress > i {
      display: block;
      height: 100%;
      background: linear-gradient(90deg, #4f46e5, #0ea5e9);
    }
  `;
  if (!$('#dubuV5EnhancementStyle')) {
    document.head.appendChild(style);
  }

  function safeGetLocal(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }
  function safeSetLocal(key, val) {
    try { window.localStorage.setItem(key, val); } catch (_) {}
  }

  function installMentor() {
    if ($('#dubuMentorFab')) return;

    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'dubuMentorFab';
    fab.textContent = '💬 서여진 진로 멘토';

    const panel = document.createElement('section');
    panel.id = 'dubuMentorPanel';
    panel.hidden = true;
    panel.setAttribute('aria-label', '서여진 AI 진로 멘토');
    panel.innerHTML = `
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">
        <img src="./assets/서여진.png" alt="서여진 진로 멘토"
          onerror="this.style.display='none'"
          style="width:68px;height:80px;object-fit:contain;border-radius:14px;background:#fff1f2;padding:4px">
        <div style="min-width:0">
          <b style="font-size:17px;color:#0f172a">서여진</b>
          <div class="dubu-v2-muted">관심과 강점을 함께 찾는 진로 멘토</div>
          <a href="${esc(thinkerbellUrl())}" target="_blank" rel="noopener noreferrer"
            style="display:inline-block;margin-top:3px;font-size:11px;font-weight:700;color:#4f46e5;text-decoration:underline">
            🔔 띵커벨 활동방 바로가기 ↗
          </a>
        </div>
        <button type="button" id="dubuMentorClose" aria-label="닫기"
          style="margin-left:auto;border:0;background:#f1f5f9;color:#334155;border-radius:9px;padding:6px 10px;font-weight:800;cursor:pointer">✕</button>
      </div>

      <div id="dubuStudentJoin" class="dubu-v2-card" style="margin:8px 0;padding:12px">
        <b style="font-size:13px;color:#0f172a">학급 참여 등록 (선택)</b>
        <p class="dubu-v2-muted" style="margin-top:2px">접속 코드가 있는 경우 학급을 등록할 수 있으며, 등록 전에도 바로 진로 질문을 할 수 있습니다.</p>
        <select id="dubuJoinClass" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:10px;margin:6px 0;font-size:13px;background:#fff">
          <option value="">학급 선택</option>
          ${CLASS_NAMES.map(x => `<option value="${x}">${x}</option>`).join('')}
        </select>
        <input id="dubuJoinAlias" maxlength="30" placeholder="별칭(닉네임, 예: 탐구러1)"
          style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:10px;margin:4px 0;font-size:13px">
        <input id="dubuJoinCode" type="password" autocomplete="off" placeholder="학급 접속 코드"
          style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:10px;margin:4px 0;font-size:13px">
        <button type="button" id="dubuJoinBtn" class="dubu-v2-btn" style="width:100%;margin-top:6px;background:#0f766e">학급 등록</button>
        <div id="dubuJoinStatus" class="dubu-v2-muted" style="margin-top:6px;font-weight:600"></div>
      </div>

      <p class="dubu-v2-muted">개인정보는 입력하지 말고, 관심 분야와 고민을 중심으로 질문해 주세요.</p>
      <div id="dubuMentorReply" class="dubu-v2-card" style="min-height:88px;margin:10px 0;padding:12px;white-space:pre-wrap;font-size:13px;color:#1e293b;background:#f8fafc">안녕! 나는 서여진이야. 좋아하는 과목, 즐거웠던 활동, 궁금한 고등학교나 직업부터 편하게 이야기해 볼까?</div>
      <textarea id="dubuMentorQuestion" rows="3" placeholder="예: 그림 그리기와 생명과학을 좋아해. 어떤 고등학교와 진로를 탐색하면 좋을까?"
        style="width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:10px;font-size:13px"></textarea>
      <button type="button" id="dubuMentorAsk" class="dubu-v2-btn" style="width:100%;margin-top:8px">서여진에게 질문하기</button>
      <div class="dubu-v2-muted" style="margin-top:8px">AI 답변은 진로 탐색을 돕는 참고 정보이며, 최종 선택은 다양한 경험과 상담을 통해 결정해요.</div>
    `;

    document.body.append(fab, panel);
    fab.onclick = () => { panel.hidden = !panel.hidden; };
    $('#dubuMentorClose').onclick = () => { panel.hidden = true; };
    $('#dubuMentorAsk').onclick = askMentor;
    $('#dubuJoinBtn').onclick = joinClass;

    const savedClass = safeGetLocal('dubu_v2_class_name');
    if (savedClass && $('#dubuJoinClass')) {
      $('#dubuJoinClass').value = savedClass;
      $('#dubuJoinStatus').textContent = `${savedClass} 학급 등록 정보가 저장되어 있습니다.`;
    }
  }

  function buildLocalMentorGuide(question) {
    const q = String(question || '').trim();
    const tips = [];
    if (/코딩|컴퓨터|소프트웨어|게임|ai|인공지능|정보|보안/i.test(q)) {
      tips.push('• SW·AI 마이스터고, 정보/코딩 특성화고, 또는 일반고의 고교학점제 정보·수학 심화 과목을 비교해 보세요.');
    }
    if (/과학|생명|실험|의학|화학|물리|지구/i.test(q)) {
      tips.push('• 과학고·과학중점 일반고의 실험·과제연구 활동과 바이오/이공계 진로 연계 과정을 살펴보세요.');
    }
    if (/그림|디자인|미술|음악|영상|웹툰|창작|예체능/i.test(q)) {
      tips.push('• 예술고·콘텐츠/미디어 특성화고의 실기·포트폴리오 준비 방식과 일반고 동아리 활동을 함께 비교해 보세요.');
    }
    if (/언어|영어|외국어|국제|토론|글쓰기|사회|경영/i.test(q)) {
      tips.push('• 외국어고·국제고·자사고 및 일반고의 인문·사회 선택과목과 토론·동아리 활동을 확인해 보세요.');
    }
    if (tips.length === 0) {
      tips.push('• 일반고(고교학점제 선택과목), 특목고, 마이스터고, 특성화고 중 내 흥미와 통학 여건에 맞는 학교를 골라 비교해 보세요.');
      tips.push('• 모둠 활동실에서 학교명과 매력 포인트를 정리하고, 띵커벨 활동방에서 친구들의 아이디어도 함께 살펴보세요.');
    }
    return `안녕! 나는 서여진이야. "${q}"에 대해 함께 생각해 보자!

${tips.join('
')}

💡 다음 추천 질문: "이 진로와 어울리는 고등학교를 고를 때 꼭 확인해야 할 3가지 기준은 뭐야?"`;
  }

  async function joinClass() {
    const c = client();
    const status = $('#dubuJoinStatus');
    const class_name = $('#dubuJoinClass')?.value || '';
    const join_code = $('#dubuJoinCode')?.value || '';
    const student_alias = ($('#dubuJoinAlias')?.value || '').trim();

    if (!c) {
      if (status) status.textContent = 'Supabase 연결을 확인해 주세요.';
      return;
    }
    if (!class_name || join_code.length < 4) {
      if (status) status.textContent = '학급과 접속 코드를 입력해 주세요.';
      return;
    }

    const btn = $('#dubuJoinBtn');
    if (btn) { btn.disabled = true; btn.textContent = '등록 중…'; }

    try {
      let { data: { session } } = await c.auth.getSession();
      if (!session) {
        const { data, error } = await c.auth.signInAnonymously();
        if (error) throw error;
        session = data.session;
      }
      const { data, error } = await c.functions.invoke('join-class', {
        body: { class_name, join_code, student_alias }
      });
      if (error) throw error;
      if (!data?.class_id) throw new Error('학급 식별자를 받지 못했습니다.');

      safeSetLocal('dubu_v2_class_id', data.class_id);
      safeSetLocal('dubu_v2_class_name', class_name);
      if (status) status.textContent = `${class_name} 학급 등록이 완료되었습니다.`;
      if ($('#dubuJoinCode')) $('#dubuJoinCode').value = '';
      await saveStudentProgress();
    } catch (e) {
      if (status) status.textContent = '학급 등록 안내: ' + (e?.message || e);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '학급 등록'; }
    }
  }

  function collectLocalProgress() {
    const state = bridge().getState?.() || {};
    const rawGroups = state.groups;
    const groupList = Array.isArray(rawGroups)
      ? rawGroups
      : (rawGroups && typeof rawGroups === 'object' ? Object.values(rawGroups) : []);

    const students = new Set();
    const classes = new Set();
    const done = [];

    groupList.forEach(g => {
      if (!g) return;
      const cls = g.className || g.class_name || g.class || '';
      const hasActivity = Boolean((g.schoolName && String(g.schoolName).trim()) || (g.summary && String(g.summary).trim()) || (g.status && g.status !== '대기'));
      if (hasActivity) {
        if (cls) classes.add(cls);
        if (g.completed || g.status === '완료' || g.status === 'completed') done.push(g);
      }
      const members = Array.isArray(g.members) ? g.members : [];
      members.forEach(m => students.add(m.studentId || m.name || JSON.stringify(m)));
    });

    if (Array.isArray(state.participants)) {
      state.participants.forEach(p => {
        if (p) students.add(p.id || `${p.className || ''}_${p.studentId || ''}_${p.name || ''}`);
      });
    }

    const activeCount = groupList.filter(g => g && ((g.schoolName && String(g.schoolName).trim()) || (g.summary && String(g.summary).trim()) || (g.status && g.status !== '대기'))).length;
    return {
      groups: activeCount,
      classes: classes.size,
      participants: students.size,
      completed: done.length
    };
  }

  async function saveStudentProgress() {
    const c = client();
    if (!c) return;
    const class_id = safeGetLocal('dubu_v2_class_id');
    if (!class_id) return;
    try {
      const { data: { user } } = await c.auth.getUser();
      if (!user) return;
      const stats = collectLocalProgress();
      const progress = Math.min(100, Math.round((stats.groups ? stats.completed / Math.max(1, stats.groups) : 0) * 100));
      const { error } = await c.from('dubu_class_progress').upsert({
        class_id,
        activity_key: 'career_exploration',
        student_id: user.id,
        payload: { groups: stats.groups, completed: stats.completed, participantCount: stats.participants },
        progress_percent: progress,
        completed: stats.completed >= 1 && progress >= 100,
        updated_at: new Date().toISOString()
      }, { onConflict: 'class_id,activity_key,student_id' });
      if (error) console.warn('progress sync:', error.message);
    } catch (_) {}
  }

  async function askMentor() {
    const q = ($('#dubuMentorQuestion')?.value || '').trim();
    if (!q) return bridge().toast?.('질문을 입력해 주세요.', 'warning');
    const out = $('#dubuMentorReply');
    const btn = $('#dubuMentorAsk');
    if (btn) { btn.disabled = true; btn.textContent = '생각하는 중…'; }

    try {
      const c = client();
      const classId = safeGetLocal('dubu_v2_class_id');
      if (c && classId) {
        const { data: { session } } = await c.auth.getSession();
        if (session) {
          const { data, error } = await c.functions.invoke('career-mentor', {
            body: { question: q, class_id: classId }
          });
          if (!error && data?.answer) {
            if (out) out.textContent = data.answer;
            return;
          }
        }
      }
      if (out) out.textContent = buildLocalMentorGuide(q);
    } catch (_) {
      if (out) out.textContent = buildLocalMentorGuide(q);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '서여진에게 질문하기'; }
    }
  }

  function installAchievementCenter() {
    const home = $('#view-home');
    if (!home || $('#dubuAchievementCenter')) return;
    const card = document.createElement('section');
    card.id = 'dubuAchievementCenter';
    card.className = 'dubu-v2-card';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div>
          <h3 style="font-size:18px;font-weight:900;color:#0f172a">🏅 나의 진로 탐험 성취</h3>
          <p class="dubu-v2-muted">모둠 탐구와 참여 활동을 진행할수록 탐험 레벨과 배지가 쌓여요.</p>
        </div>
        <div id="dubuAchievementLevel" style="font-weight:900;color:#4338ca;background:#eef2ff;padding:8px 12px;border-radius:12px;font-size:13px">Lv.1 새싹 탐험가</div>
      </div>
      <div class="dubu-v2-grid" style="margin-top:12px">
        <div class="dubu-v2-kpi"><b id="dubuAchievementPoints">0P</b><span>탐험 포인트</span></div>
        <div class="dubu-v2-kpi"><b id="dubuAchievementTasks">0/4</b><span>성취 미션</span></div>
      </div>
      <div id="dubuAchievementBadges" class="dubu-v2-grid" style="margin-top:10px"></div>
    `;
    const marker = home.querySelector(':scope > *:first-child');
    if (marker) marker.after(card); else home.prepend(card);
    renderAchievements();
  }

  function renderAchievements() {
    const stats = collectLocalProgress();
    const milestones = [
      { id: 'start', name: '첫 발걸음', desc: '모둠 탐구 활동 시작', ok: stats.groups >= 1, pts: 10, ico: '🌱' },
      { id: 'team', name: '협력 탐험가', desc: '활동 모둠 3개 이상', ok: stats.groups >= 3, pts: 20, ico: '🤝' },
      { id: 'finish', name: '미션 완주', desc: '탐구 완료 1개 이상', ok: stats.completed >= 1, pts: 30, ico: '🏁' },
      { id: 'explore', name: '진로 개척자', desc: '참여 인원 3명 이상', ok: stats.participants >= 3, pts: 40, ico: '🚀' }
    ];
    const earned = milestones.filter(x => x.ok);
    const points = earned.reduce((a, x) => a + x.pts, 0);
    const level = 1 + Math.floor(points / 40);
    const names = ['새싹 탐험가', '호기심 탐험가', '협력 탐험가', '진로 개척자', '꿈 설계자'];

    const lv = $('#dubuAchievementLevel');
    if (lv) lv.textContent = `Lv.${level} ${names[Math.min(level - 1, names.length - 1)]}`;
    const pt = $('#dubuAchievementPoints');
    if (pt) pt.textContent = points + 'P';
    const ts = $('#dubuAchievementTasks');
    if (ts) ts.textContent = earned.length + '/4';
    const b = $('#dubuAchievementBadges');
    if (b) {
      b.innerHTML = milestones.map(x => `
        <div class="dubu-v2-kpi" style="opacity:${x.ok ? 1 : 0.55}">
          <div style="font-size:22px">${x.ok ? x.ico : '🔒'}</div>
          <b style="font-size:14px;margin-top:4px">${esc(x.name)}</b>
          <div class="dubu-v2-muted">${esc(x.desc)}</div>
          <div class="dubu-v2-muted" style="margin-top:2px">${x.ok ? '획득 완료' : '도전 중'} · ${x.pts}P</div>
        </div>
      `).join('');
    }
  }

  function installTeacherBoard() {
    const body = $('#teacherDashboardBody');
    if (!body || $('#dubuV2TeacherBoard')) return;

    const section = document.createElement('section');
    section.id = 'dubuV2TeacherBoard';
    section.className = 'dubu-v2-card space-y-4';
    section.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div>
          <h3 style="font-size:18px;font-weight:900;color:#0f172a">📊 6개 학급 통합 수업 현황판</h3>
          <p class="dubu-v2-muted">학급별 진척·참여·완료 현황을 확인하고 평가·백업·초기화를 수행합니다.</p>
        </div>
        <button type="button" id="dubuV2Refresh" class="dubu-v2-btn">새로고침</button>
      </div>
      <div id="dubuV2Kpis" class="dubu-v2-grid"></div>
      <div id="dubuV2Classes" class="dubu-v2-grid"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" id="dubuV2Report" class="dubu-v2-btn">📄 수업 보고서 다운로드</button>
        <button type="button" id="dubuV2Backup" class="dubu-v2-btn" style="background:#0f766e">🛟 지금 백업</button>
      </div>
      <div class="dubu-v2-card" style="border:1px solid #fecaca;background:#fff7f7">
        <h4 style="font-weight:900;color:#991b1b">🧹 학급·모둠 데이터 초기화 (교사 전용)</h4>
        <p class="dubu-v2-muted" style="margin:5px 0 10px">선택 학급 또는 6개 학급 전체의 학생 등록, 활동 진척, 평가·멘토·데모 기록을 초기화합니다. 실행 전 JSON 백업을 먼저 저장합니다.</p>
        <div class="dubu-v2-grid">
          <select id="dubuResetClass" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px;background:#fff">
            <option value="">전체 6개 학급</option>
            ${CLASS_NAMES.map(x => `<option value="${x}">${x}</option>`).join('')}
          </select>
          <select id="dubuResetMode" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px;background:#fff">
            <option value="demo">초기화 후 예시 데이터 다시 넣기</option>
            <option value="empty">완전히 비우기</option>
          </select>
        </div>
        <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13px;color:#334155">
          <input id="dubuResetConfirm" type="checkbox"> 삭제 범위와 대상 학급을 확인했습니다.
        </label>
        <button type="button" id="dubuV2Reset" class="dubu-v2-btn" style="margin-top:9px;background:#b91c1c">선택 범위 초기화 실행</button>
        <p id="dubuResetStatus" class="dubu-v2-muted" style="margin-top:7px">초기화는 교사 인증 및 서버 권한 검증을 통과해야 실행됩니다.</p>
      </div>
      <div class="dubu-v2-card" style="background:#f8fafc">
        <h4 style="font-weight:900;margin-bottom:8px;color:#0f172a">📝 교사 평가 및 피드백 기록</h4>
        <div class="dubu-v2-grid">
          <select id="dubuEvalClass" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px;background:#fff">
            ${CLASS_NAMES.map(x => `<option value="${x}">${x}</option>`).join('')}
          </select>
          <select id="dubuEvalScore" style="padding:9px;border:1px solid #cbd5e1;border-radius:10px;background:#fff">
            <option value="5">매우 우수 (5)</option>
            <option value="4">우수 (4)</option>
            <option value="3" selected>보통 (3)</option>
            <option value="2">보완 필요 (2)</option>
            <option value="1">추가 지도 필요 (1)</option>
          </select>
        </div>
        <textarea id="dubuEvalSummary" rows="2" placeholder="수업 종합 평가" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px;background:#fff"></textarea>
        <textarea id="dubuEvalStrengths" rows="2" placeholder="잘한 점 및 학생 성취" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px;background:#fff"></textarea>
        <textarea id="dubuEvalNext" rows="2" placeholder="다음 차시 지도 및 보완 계획" style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px;margin-top:8px;background:#fff"></textarea>
        <button type="button" id="dubuEvalSave" class="dubu-v2-btn" style="margin-top:8px;background:#0f766e">평가 저장</button>
        <span id="dubuEvalStatus" class="dubu-v2-muted" style="margin-left:8px"></span>
      </div>
      <p id="dubuV2Status" class="dubu-v2-muted">현황 데이터 연결 대기 중</p>
    `;

    const first = body.firstElementChild;
    if (first) body.insertBefore(section, first.nextSibling); else body.append(section);

    $('#dubuV2Refresh').onclick = loadTeacherBoard;
    $('#dubuV2Report').onclick = downloadReport;
    $('#dubuV2Backup').onclick = backupState;
    $('#dubuEvalSave').onclick = saveTeacherEvaluation;
    $('#dubuV2Reset').onclick = resetClassData;
    loadTeacherBoard();
  }

  async function loadTeacherBoard() {
    if (!isTeacher()) return;
    const c = client();
    const status = $('#dubuV2Status');
    let classRows = [];

    if (c) {
      try {
        const { data, error } = await c.from('dubu_class_dashboard').select('*').order('class_name');
        if (error) throw error;
        classRows = data || [];
      } catch (e) {
        if (status) status.textContent = 'DB 현황판 조회 안내: ' + (e?.message || e);
      }
    }

    const displayRows = classRows.length
      ? classRows
      : CLASS_NAMES.map(class_name => ({
          class_name,
          participant_count: 0,
          group_count: 0,
          completed_count: 0,
          progress_percent: 0,
          updated_at: null,
          has_demo_data: false
        }));

    if ($('#dubuV2Kpis')) {
      $('#dubuV2Kpis').innerHTML = `
        <div class="dubu-v2-kpi"><b>${displayRows.length}</b><span>운영 학급</span></div>
        <div class="dubu-v2-kpi"><b>${displayRows.reduce((a, r) => a + (r.participant_count || 0), 0)}</b><span>참여 학생</span></div>
        <div class="dubu-v2-kpi"><b>${displayRows.reduce((a, r) => a + (r.group_count || 0), 0)}</b><span>모둠</span></div>
        <div class="dubu-v2-kpi"><b>${displayRows.reduce((a, r) => a + (r.completed_count || 0), 0)}</b><span>완료 활동</span></div>
      `;
    }

    if ($('#dubuV2Classes')) {
      $('#dubuV2Classes').innerHTML = displayRows.map(r => {
        const p = Math.min(100, Math.max(0, Number(r.progress_percent || 0)));
        return `
          <article class="dubu-v2-kpi">
            <b style="font-size:16px">${esc(r.class_name)}${r.has_demo_data ? '<span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:99px;background:#fef3c7;color:#92400e;font-size:10px;vertical-align:middle">예시</span>' : ''}</b>
            <p class="dubu-v2-muted">학생 ${r.participant_count || 0}명 · 모둠 ${r.group_count || 0}개</p>
            <p class="dubu-v2-muted">완료 활동 ${r.completed_count || 0}개</p>
            <div class="dubu-v2-progress"><i style="width:${p}%"></i></div>
            <p class="dubu-v2-muted" style="margin-top:4px">${p}% · ${r.updated_at ? new Date(r.updated_at).toLocaleString('ko-KR') : '동기화 기록 없음'}</p>
          </article>
        `;
      }).join('');
    }

    if (status && classRows.length) {
      status.textContent = 'Supabase 학급별 현황 데이터를 불러왔습니다.';
    }
  }

  async function resetClassData() {
    const c = client();
    const status = $('#dubuResetStatus');
    const btn = $('#dubuV2Reset');
    if (!c || !isTeacher()) {
      if (status) status.textContent = '교사 인증이 확인되지 않아 초기화를 중단했습니다.';
      return;
    }
    if (!$('#dubuResetConfirm')?.checked) {
      if (status) status.textContent = '확인 체크박스를 먼저 선택해 주세요.';
      return;
    }

    const className = $('#dubuResetClass')?.value || null;
    const mode = $('#dubuResetMode')?.value || 'demo';
    const scope = className || '전체 6개 학급';
    const phrase = className ? `초기화 ${className}` : '전체 초기화';
    const typed = window.prompt(
      `주의: ${scope}의 학생 등록·모둠/활동 진척·평가·멘토 기록이 삭제됩니다.
실행하려면 아래 문구를 그대로 입력하세요.
${phrase}`
    );
    if (typed !== phrase) {
      if (status) status.textContent = '확인 문구가 일치하지 않아 취소했습니다.';
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = '백업 및 초기화 중…'; }
    try {
      await backupState();
      const { error } = await c.rpc('dubu_teacher_reset_classroom', {
        p_class_name: className,
        p_seed_demo: mode === 'demo'
      });
      if (error) throw error;
      if (status) status.textContent = `초기화 완료: ${scope} (${mode === 'demo' ? '예시 데이터 재생성' : '완전 비움'}).`;
      if ($('#dubuResetConfirm')) $('#dubuResetConfirm').checked = false;
      await loadTeacherBoard();
      bridge().toast?.('학급 데이터 초기화가 완료되었습니다.', 'success');
    } catch (e) {
      if (status) status.textContent = '초기화 실패: ' + (e?.message || e);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '선택 범위 초기화 실행'; }
    }
  }

  async function backupState() {
    const c = client();
    const state = bridge().getState?.() || {};
    const snapshot = {
      created_at: new Date().toISOString(),
      schema_version: 5,
      teacher_uid: teacherUid(),
      app_state: state
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dubu-platform-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    try {
      if (c && isTeacher()) {
        const { data: { user } } = await c.auth.getUser();
        if (user) {
          await c.from('dubu_platform_backups').insert({ created_by: user.id, backup_json: snapshot });
        }
      }
    } catch (_) {}

    bridge().toast?.('현재 상태를 JSON으로 백업했습니다.', 'success');
    return snapshot;
  }

  async function saveTeacherEvaluation() {
    const c = client();
    const status = $('#dubuEvalStatus');
    if (!c || !isTeacher()) {
      if (status) status.textContent = '교사 인증 세션이 필요합니다.';
      return;
    }
    try {
      const cls = $('#dubuEvalClass')?.value;
      const { data: classRow, error: classErr } = await c.from('dubu_classes').select('id').eq('class_name', cls).single();
      if (classErr || !classRow) throw classErr || new Error('학급 정보를 찾을 수 없습니다.');
      const { data: { user } } = await c.auth.getUser();
      const payload = {
        class_id: classRow.id,
        evaluator_id: user.id,
        score: Number($('#dubuEvalScore')?.value || 3),
        summary: ($('#dubuEvalSummary')?.value || '').trim(),
        strengths: ($('#dubuEvalStrengths')?.value || '').trim(),
        next_steps: ($('#dubuEvalNext')?.value || '').trim()
      };
      const { error } = await c.from('dubu_class_evaluations').insert(payload);
      if (error) throw error;
      if (status) status.textContent = '평가를 저장했습니다.';
      if ($('#dubuEvalSummary')) $('#dubuEvalSummary').value = '';
      if ($('#dubuEvalStrengths')) $('#dubuEvalStrengths').value = '';
      if ($('#dubuEvalNext')) $('#dubuEvalNext').value = '';
    } catch (e) {
      if (status) status.textContent = '저장 실패: ' + (e?.message || e);
    }
  }

  async function downloadReport() {
    const c = client();
    let rows = [];
    let evaluations = [];
    try {
      if (c) {
        const { data, error } = await c.from('dubu_class_dashboard').select('*').order('class_name');
        if (error) throw error;
        rows = data || [];
        const { data: ev, error: evErr } = await c.from('dubu_class_evaluations')
          .select('score,summary,strengths,next_steps,created_at,class_id')
          .order('created_at', { ascending: false });
        if (!evErr) evaluations = ev || [];
      }
    } catch (e) {
      bridge().toast?.('보고서 데이터 조회 실패: ' + (e?.message || e), 'error');
      return;
    }

    const lines = [['학급', '참여 학생', '모둠 수', '완료 활동', '진척률(%)', '최근 갱신', '최근 평가 점수', '종합 평가', '잘한 점', '다음 지도 계획']];
    rows.forEach(r => {
      const ev = evaluations.find(x => x.class_id === r.class_id);
      lines.push([r.class_name, r.participant_count, r.group_count, r.completed_count, r.progress_percent, r.updated_at, ev?.score, ev?.summary, ev?.strengths, ev?.next_steps]);
    });
    const csv = '﻿' + lines.map(row => row.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('
');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '진로탐색_학급별_수업보고서.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    bridge().toast?.('학급별 수업 보고서 CSV를 다운로드했습니다.', 'success');
  }

  function init() {
    installMentor();
    installAchievementCenter();
    if (location.pathname.endsWith('teacher.html') || $('#teacherDashboardBody')) {
      installTeacherBoard();
    }
    setInterval(() => {
      renderAchievements();
      if (safeGetLocal('dubu_v2_class_id')) saveStudentProgress();
      if (isTeacher()) {
        installTeacherBoard();
        loadTeacherBoard();
      }
    }, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
