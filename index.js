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
      const { imageBase64 } = await request.json();

      if (!env.VISION_API_KEY) {
        throw new Error("ยังไม่ได้ตั้งค่า VISION_API_KEY ใน Cloudflare Workers");
      }

      // เรียกใช้ Google Cloud Vision API (ฟีเจอร์ WEB_DETECTION)
      const visionRes = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${env.VISION_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: [
              {
                image: { content: imageBase64 },
                features: [{ type: "WEB_DETECTION", maxResults: 10 }],
              },
            ],
          }),
        }
      );

      const visionData = await visionRes.json();

      if (!visionRes.ok) {
        throw new Error(visionData.error?.message || "เรียก Vision API ไม่สำเร็จ");
      }

      const webDetection = visionData.responses?.[0]?.webDetection || {};

      // คัดกรองเฉพาะข้อมูลที่จำเป็นส่งกลับให้หน้าเว็บ
      const result = {
        bestGuessLabels: webDetection.bestGuessLabels || [],
        webEntities: (webDetection.webEntities || []).filter((e) => e.description),
        pagesWithMatchingImages: webDetection.pagesWithMatchingImages || [],
        fullMatchingImages: webDetection.fullMatchingImages || [],
        partialMatchingImages: webDetection.partialMatchingImages || [],
      };

      return new Response(JSON.stringify(result), {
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
