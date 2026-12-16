export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*", // เปลี่ยนเป็น URL GitHub Pages ของคุณเมื่อใช้งานจริง
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
    }

    try {
      const { topic, gradeLevel } = await request.json();

      if (!topic) {
        throw new Error("กรุณาระบุหัวข้อใบงานที่ต้องการสร้าง");
      }

      if (!env.GEMINI_API_KEY) {
        throw new Error("ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Cloudflare Workers");
      }

      const prompt = `สร้างแบบฝึกหัดสื่อการสอนแบบโยงเส้นจับคู่ จำนวน 5 ข้อ
หัวข้อ: "${topic}"
ระดับชั้น: "${gradeLevel || "ประถมศึกษา"}"

กติกา:
1. เนื้อหาต้องถูกต้องตามหลักวิชาการ เข้าใจง่าย เหมาะกับระดับชั้น
2. leftIcon ให้ใส่อีโมจิ (Emoji) ที่สื่อความหมายตรงกับโจทย์ข้อนั้นเพียง 1 ตัว
3. leftText คือข้อความฝั่งซ้าย (โจทย์) สั้นกระชับ
4. rightText คือข้อความฝั่งขวา (คำตอบที่คู่กัน) สั้นกระชับ
5. ตอบกลับเป็น JSON ตามรูปแบบนี้เท่านั้น ห้ามมีข้อความอื่นปน:
{
  "title": "ชื่อใบงานที่น่าสนใจ",
  "instruction": "คำชี้แจงสั้นๆ สำหรับนักเรียน",
  "pairs": [
    { "id": "1", "leftIcon": "🐶", "leftText": "สุนัข", "rightText": "Dog" },
    { "id": "2", "leftIcon": "🐱", "leftText": "แมว", "rightText": "Cat" },
    { "id": "3", "leftIcon": "🐦", "leftText": "นก", "rightText": "Bird" },
    { "id": "4", "leftIcon": "🐟", "leftText": "ปลา", "rightText": "Fish" },
    { "id": "5", "leftIcon": "🐷", "leftText": "หมู", "rightText": "Pig" }
  ]
}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
            },
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "เรียก Gemini API ไม่สำเร็จ");
      }

      const worksheetJson = data.candidates?.[0]?.content?.parts?.[0]?.text;

      return new Response(worksheetJson, {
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
