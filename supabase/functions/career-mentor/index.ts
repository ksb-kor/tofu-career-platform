import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const openaiKey = Deno.env.get("OPENAI_API_KEY") || "";
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return new Response(JSON.stringify({ error: "인증 토큰이 필요합니다." }), { status: 401, headers: corsHeaders });

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: userRes, error: userErr } = await adminClient.auth.getUser(token);
    if (userErr || !userRes?.user) {
      return new Response(JSON.stringify({ error: "유효하지 않은 사용자 세션입니다." }), { status: 401, headers: corsHeaders });
    }

    const { question, class_id } = await req.json();
    const q = String(question || "").trim();
    if (!q) return new Response(JSON.stringify({ error: "질문을 입력해 주세요." }), { status: 400, headers: corsHeaders });

    let answer = "";
    if (openaiKey) {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${openaiKey}`
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "너는 중학생 고등학교 진로 탐색을 돕는 친절하고 따뜻한 AI 멘토 '서여진'이야. 특목고·마이스터고·특성화고·일반고/고교학점제 관점에서 학생의 흥미와 적성을 바탕으로 구체적인 탐색 방향과 질문을 제안해 줘."
            },
            { role: "user", content: q }
          ],
          max_tokens: 500
        })
      });
      const json = await resp.json();
      answer = json?.choices?.[0]?.message?.content?.trim() || "";
    }

    if (!answer) {
      answer = `안녕! 나는 서여진이야. "${q}"에 대해 함께 생각해 보자!
1) 좋아하는 과목이나 활동과 연결되는 고교 유형(일반고·특목고·마이스터고·특성화고)을 비교해 보세요.
2) 학교알리미나 띵커벨 활동방에서 실제 교육과정과 동아리 특징을 확인해 보면 더 뚜렷한 기준이 생길 거야!`;
    }

    await adminClient.from("dubu_mentor_sessions").insert({
      user_id: userRes.user.id,
      class_id: class_id || null,
      question: q.slice(0, 1000),
      answer: answer.slice(0, 4000)
    });

    return new Response(JSON.stringify({ ok: true, answer }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), { status: 500, headers: corsHeaders });
  }
});
