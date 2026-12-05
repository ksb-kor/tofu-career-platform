// 두부쌤 고등학교 진로 탐색 플랫폼 환경 설정 (v5)
// service_role 키나 비밀키는 절대 클라이언트 코드에 넣지 마세요.
window.DUBU_SUPABASE_URL = window.DUBU_SUPABASE_URL || "https://epmnfwofkcaugsdfnlzj.supabase.co";
window.DUBU_SUPABASE_ANON_KEY = window.DUBU_SUPABASE_ANON_KEY || "sb_publishable_VE_3Ju3Xss8Sm_Z7GYh_Hg_QBL0TEtc";
window.DUBU_TEACHER_UID = window.DUBU_TEACHER_UID || "71fd9c3e-5c16-4374-b299-0b092f4c8243";
window.DUBU_THINKERBELL_URL = window.DUBU_THINKERBELL_URL || "https://sites.google.com/view/tofu1/%ED%99%88";

window.getOrCreateDubuSupabaseClient = function () {
  if (window.dubuDb && typeof window.dubuDb.auth?.signInWithPassword === "function") {
    return window.dubuDb;
  }
  const sbLib = window.supabase;
  const url = String(window.DUBU_SUPABASE_URL || "").trim();
  const key = String(window.DUBU_SUPABASE_ANON_KEY || "").trim();
  if (sbLib && typeof sbLib.createClient === "function" && url && key) {
    window.dubuDb = sbLib.createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
    return window.dubuDb;
  }
  return null;
};

window.dubuDb = window.getOrCreateDubuSupabaseClient();
