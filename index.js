export default {
  async fetch(request, env) {
    // ตั้งค่า CORS (เมื่อใช้งานจริง แนะนำให้เปลี่ยน "*" เป็น URL ของ GitHub Pages เช่น "https://username.github.io")
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // ตอบกลับ Preflight Request ของเบราว์เซอร์
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
    }

    try {
      const { contents, isJson } = await request.json();

      if (!env.GEMINI_API_KEY) {
        throw new Error("ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Cloudflare Workers");
      }

      const geminiBody = {
        contents: contents,
        systemInstruction: {
          parts: [
            {
              text: "คุณคือผู้เชี่ยวชาญด้านภูมิศาสตร์และการท่องเที่ยว ตอบคำถามเป็นภาษาไทยที่สุภาพ กระชับ และให้ข้อมูลที่เป็นประโยชน์"
            }
          ]
        }
      };

      // บังคับตอบกลับเป็น JSON เฉพาะรอบแรกที่วิเคราะห์พิกัดสถานที่
      if (isJson) {
        geminiBody.generationConfig = {
          responseMimeType: "application/json",
        };
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(geminiBody),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "เกิดข้อผิดพลาดในการเรียก Gemini API");
      }

      const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

      return new Response(JSON.stringify({ reply: replyText }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  },
};
