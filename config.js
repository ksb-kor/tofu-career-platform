// 두부쌤 고등학교 진로 탐색 플랫폼 환경 설정 (v4)
// service_role 키나 비밀키는 절대 클라이언트 코드에 넣지 마세요.
window.DUBU_SUPABASE_URL = window.DUBU_SUPABASE_URL || "https://epmnfwofkcaugsdfnlzj.supabase.co";
window.DUBU_SUPABASE_ANON_KEY = window.DUBU_SUPABASE_ANON_KEY || "sb_publishable_VE_3Ju3Xss8Sm_Z7GYh_Hg_QBL0TEtc";
window.DUBU_TEACHER_UID = window.DUBU_TEACHER_UID || "71fd9c3e-5c16-4374-b299-0b092f4c8243";
window.DUBU_THINKERBELL_URL = window.DUBU_THINKERBELL_URL || "https://sites.google.com/view/tofu1/%ED%99%88";

window.dubuDb = (
  window.supabase &&
  window.DUBU_SUPABASE_URL &&
  window.DUBU_SUPABASE_ANON_KEY &&
  !window.DUBU_SUPABASE_URL.includes("YOUR-PROJECT")
)
  ? window.supabase.createClient(window.DUBU_SUPABASE_URL, window.DUBU_SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    })
  : null;
