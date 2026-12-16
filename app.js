// ⚠️ เปลี่ยน URL นี้เป็น URL ของ Cloudflare Worker ของคุณ
const WORKER_URL = "https://your-worker-name.your-subdomain.workers.dev";

let currentBase64 = "";
let currentMimeType = "image/jpeg";
let userCoords = null;
let chatHistory = []; // เก็บประวัติการสนทนาทั้งหมดสำหรับ Multi-turn Q&A

// อ้างอิง DOM Elements
const imageInput = document.getElementById("imageInput");
const previewContainer = document.getElementById("previewContainer");
const imagePreview = document.getElementById("imagePreview");
const analyzeBtn = document.getElementById("analyzeBtn");
const loadingBox = document.getElementById("loadingBox");
const loadingText = document.getElementById("loadingText");
const resultCard = document.getElementById("resultCard");
const chatSection = document.getElementById("chatSection");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendChatBtn = document.getElementById("sendChatBtn");

// 1. เมื่อผู้ใช้เลือกรูปภาพ -> ย่อขนาดและแสดงตัวอย่าง
imageInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const resized = await resizeImage(file, 900); // ย่อกว้างสุด 900px เพื่อความเร็วในการส่งแชท
  currentBase64 = resized.base64;
  currentMimeType = resized.mimeType;

  imagePreview.src = `data:${currentMimeType};base64,${currentBase64}`;
  previewContainer.classList.remove("hidden");
  resultCard.classList.add("hidden");
  chatSection.classList.add("hidden");
  chatHistory = [];
});

// 2. กดปุ่มวิเคราะห์สถานที่
analyzeBtn.addEventListener("click", async () => {
  if (!currentBase64) return;

  analyzeBtn.disabled = true;
  loadingBox.classList.remove("hidden");
  resultCard.classList.add("hidden");
  chatSection.classList.add("hidden");

  try {
    // ดึงพิกัด GPS ปัจจุบันของผู้ใช้
    loadingText.textContent = "กำลังขอสิทธิ์เข้าถึงตำแหน่ง GPS ของคุณ...";
    userCoords = await getUserLocation().catch(() => null);

    loadingText.textContent = "กำลังส่งรูปให้ AI วิเคราะห์สถานที่...";
    const userLocText = userCoords
      ? `พิกัดปัจจุบันของผู้ใช้คือ ละติจูด ${userCoords.lat}, ลองจิจูด ${userCoords.lng}`
      : "ไม่ทราบพิกัดปัจจุบันของผู้ใช้";

    const prompt = `วิเคราะห์สถานที่ในรูปภาพนี้โดยละเอียด (${userLocText})
ตอบกลับเป็น JSON ตามโครงสร้างนี้เท่านั้น:
{
  "place_name": "ชื่อสถานที่ (ถ้าไม่ทราบแน่ชัดให้ระบุประเภทสถานที่และประเทศ)",
  "location": "ตำบล/อำเภอ/จังหวัด และประเทศ",
  "confidence": "สูง หรือ ปานกลาง หรือ ต่ำ",
  "latitude": 13.7563,
  "longitude": 100.5018,
  "summary": "คำอธิบายสั้นๆ เกี่ยวกับสถานที่นี้",
  "clues": ["จุดสังเกตที่ 1", "จุดสังเกตที่ 2"]
}`;

    // เริ่มต้นประวัติแชทด้วยรูปภาพและคำสั่งแรก
    chatHistory = [
      {
        role: "user",
        parts: [
          { text: prompt },
          { inline_data: { mime_type: currentMimeType, data: currentBase64 } },
        ],
      },
    ];

    const replyText = await callWorker(chatHistory, true);
    chatHistory.push({ role: "model", parts: [{ text: replyText }] });

    const data = JSON.parse(replyText);
    renderAnalysisResult(data);
  } catch (err) {
    alert("เกิดข้อผิดพลาด: " + err.message);
  } finally {
    analyzeBtn.disabled = false;
    loadingBox.classList.add("hidden");
  }
});

// 3. ระบบถาม-ตอบต่อเนื่อง (Multi-turn Chat)
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const question = chatInput.value.trim();
  if (!question) return;

  appendChatBubble("user", question);
  chatInput.value = "";
  chatInput.disabled = true;
  sendChatBtn.disabled = true;

  const typingId = appendChatBubble("ai", "กำลังคิดคำตอบ...");

  try {
    chatHistory.push({
      role: "user",
      parts: [{ text: question }],
    });

    const replyText = await callWorker(chatHistory, false);
    chatHistory.push({ role: "model", parts: [{ text: replyText }] });

    document.getElementById(typingId).textContent = replyText;
  } catch (err) {
    document.getElementById(typingId).textContent = "ขออภัย เกิดข้อผิดพลาด: " + err.message;
  } finally {
    chatInput.disabled = false;
    sendChatBtn.disabled = false;
    chatInput.focus();
  }
});

// --- Helper Functions ---

async function callWorker(contents, isJson) {
  const res = await fetch(WORKER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents, isJson }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "เชื่อมต่อ Worker ไม่สำเร็จ");
  return json.reply;
}

function renderAnalysisResult(data) {
  document.getElementById("placeName").textContent = data.place_name || "ไม่ทราบชื่อสถานที่";
  document.getElementById("placeLocation").textContent = data.location || "-";
  document.getElementById("confidenceBadge").textContent = `ความมั่นใจ: ${data.confidence || "ปานกลาง"}`;
  document.getElementById("placeSummary").textContent = data.summary || "";

  // แสดงจุดสังเกต
  const cluesList = document.getElementById("cluesList");
  cluesList.innerHTML = "";
  (data.clues || []).forEach((clue) => {
    const li = document.createElement("li");
    li.textContent = clue;
    cluesList.appendChild(li);
  });

  // คำนวณระยะห่างจากผู้ใช้ (กม.)
  const distanceEl = document.getElementById("distanceText");
  const mapsLink = document.getElementById("mapsLink");

  if (userCoords && data.latitude && data.longitude) {
    const km = calculateDistanceKm(userCoords.lat, userCoords.lng, data.latitude, data.longitude);
    distanceEl.textContent = `${km.toLocaleString()} กม.`;
    mapsLink.href = `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lng}&destination=${data.latitude},${data.longitude}`;
  } else if (data.latitude && data.longitude) {
    distanceEl.textContent = "ไม่ได้เปิด GPS";
    mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${data.latitude},${data.longitude}`;
  } else {
    distanceEl.textContent = "ไม่ทราบพิกัด";
    mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.place_name || "")}`;
  }

  resultCard.classList.remove("hidden");
  chatSection.classList.remove("hidden");
  chatMessages.innerHTML = `<div class="text-slate-400 text-center text-xs py-1">วิเคราะห์เสร็จสิ้น คุณสามารถพิมพ์ถามรายละเอียดเพิ่มเติมด้านล่างได้เลย</div>`;
}

function appendChatBubble(sender, text) {
  const id = "msg-" + Date.now();
  const wrapper = document.createElement("div");
  wrapper.className = sender === "user" ? "flex justify-end" : "flex justify-start";

  const bubble = document.createElement("div");
  bubble.id = id;
  bubble.className =
    sender === "user"
      ? "bg-indigo-600 text-white px-4 py-2 rounded-2xl rounded-br-none max-w-[80%] whitespace-pre-wrap"
      : "bg-white border border-slate-200 text-slate-800 px-4 py-2 rounded-2xl rounded-bl-none max-w-[85%] whitespace-pre-wrap shadow-xs";
  bubble.textContent = text;

  wrapper.appendChild(bubble);
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return id;
}

// สูตร Haversine คำนวณระยะทางเส้นตรงบนผิวโลก (หน่วย: กิโลเมตร)
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function getUserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("ไม่รองรับ Geolocation"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

// ย่อขนาดภาพก่อนแปลงเป็น Base64 เพื่อประหยัดแบนด์วิดท์และตอบเร็วขึ้น
function resizeImage(file, maxWidth) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        resolve({
          base64: dataUrl.split(",")[1],
          mimeType: "image/jpeg",
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}
