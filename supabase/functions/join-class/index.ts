import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return new Response(JSON.stringify({ error: "인증 토큰이 필요합니다." }), { status: 401, headers: corsHeaders });

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: userRes, error: userErr } = await adminClient.auth.getUser(token);
    if (userErr || !userRes?.user) {
      return new Response(JSON.stringify({ error: "유효하지 않은 사용자 세션입니다." }), { status: 401, headers: corsHeaders });
    }

    const { class_name, join_code, student_alias } = await req.json();
    if (!class_name || !join_code) {
      return new Response(JSON.stringify({ error: "학급과 접속 코드를 입력해 주세요." }), { status: 400, headers: corsHeaders });
    }

    const { data: clsRow, error: clsErr } = await adminClient
      .from("dubu_classes")
      .select("id, class_name, join_code_hash, active")
      .eq("class_name", class_name)
      .single();

    if (clsErr || !clsRow || !clsRow.active) {
      return new Response(JSON.stringify({ error: "활성화된 학급을 찾을 수 없습니다." }), { status: 404, headers: corsHeaders });
    }

    const inputHash = await sha256Hex(String(join_code).trim());
    if (inputHash !== clsRow.join_code_hash) {
      return new Response(JSON.stringify({ error: "학급 접속 코드가 일치하지 않습니다." }), { status: 403, headers: corsHeaders });
    }

    const { error: memErr } = await adminClient
      .from("dubu_class_memberships")
      .upsert({
        class_id: clsRow.id,
        user_id: userRes.user.id,
        student_alias: String(student_alias || "").slice(0, 30) || "학생"
      }, { onConflict: "class_id,user_id" });

    if (memErr) {
      return new Response(JSON.stringify({ error: memErr.message }), { status: 500, headers: corsHeaders });
    }

    return new Response(JSON.stringify({ ok: true, class_id: clsRow.id, class_name: clsRow.class_name }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500, headers: corsHeaders });
  }
});
