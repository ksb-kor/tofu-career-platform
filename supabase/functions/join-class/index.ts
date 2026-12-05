import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    // 최신 publishable/secret 키 환경 변수를 우선 사용하고 legacy 변수도 호환합니다.
    const publishableMap = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    const secretMap = Deno.env.get("SUPABASE_SECRET_KEYS");
    const anonKey = publishableMap
      ? (JSON.parse(publishableMap).default as string)
      : Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = secretMap
      ? (JSON.parse(secretMap).default as string)
      : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) return json({ error: "server_configuration_missing" }, 500);

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "authentication_required" }, 401);

    const authClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authError } = await authClient.auth.getUser();
    if (authError || !userData.user) return json({ error: "invalid_session" }, 401);

    const body = await req.json().catch(() => ({}));
    const class_name = String(body.class_name || "").trim();
    const join_code = String(body.join_code || "").trim();
    const student_alias = String(body.student_alias || "").trim().slice(0, 30);

    if (!["1반", "2반", "3반", "4반", "5반", "6반"].includes(class_name)) {
      return json({ error: "invalid_class" }, 400);
    }
    if (join_code.length < 8 || join_code.length > 128) return json({ error: "invalid_join_code" }, 400);
    if (!student_alias) return json({ error: "alias_required" }, 400);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: classroom, error: classError } = await admin
      .from("dubu_classes").select("id,join_code_hash,active").eq("class_name", class_name).maybeSingle();
    if (classError) throw classError;
    if (!classroom || !classroom.active || classroom.join_code_hash !== await sha256(join_code)) {
      return json({ error: "class_or_code_not_valid" }, 403);
    }

    const { error: memberError } = await admin.from("dubu_class_memberships").upsert({
      class_id: classroom.id,
      user_id: userData.user.id,
      student_alias,
    }, { onConflict: "class_id,user_id" });
    if (memberError) throw memberError;

    return json({ ok: true, class_id: classroom.id, class_name });
  } catch (error) {
    console.error("join-class:", error);
    return json({ error: "join_failed", detail: error instanceof Error ? error.message : "unknown_error" }, 500);
  }
});
