// ⚠️ เปลี่ยน URL นี้เป็น URL ของ Cloudflare Worker ของคุณ
const WORKER_URL = "https://your-worker-name.your-subdomain.workers.dev";

let currentBase64 = "";

const imageInput = document.getElementById("imageInput");
const previewContainer = document.getElementById("previewContainer");
const imagePreview = document.getElementById("imagePreview");
const searchBtn = document.getElementById("searchBtn");
const loadingBox = document.getElementById("loadingBox");
const resultCard = document.getElementById("resultCard");

// 1. เมื่อเลือกรูปภาพ -> ย่อขนาดและแสดงพรีวิว
imageInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const resized = await resizeImage(file, 1000);
  currentBase64 = resized.base64;

  imagePreview.src = `data:image/jpeg;base64,${currentBase64}`;
  previewContainer.classList.remove("hidden");
  resultCard.classList.add("hidden");
});

// 2. กดปุ่มค้นหาที่มาของภาพ
searchBtn.addEventListener("click", async () => {
  if (!currentBase64) return;

  searchBtn.disabled = true;
  loadingBox.classList.remove("hidden");
  resultCard.classList.add("hidden");

  try {
    const res = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: currentBase64 }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "ค้นหาไม่สำเร็จ");

    renderResults(data);
  } catch (err) {
    alert("เกิดข้อผิดพลาด: " + err.message);
  } finally {
    searchBtn.disabled = false;
    loadingBox.classList.add("hidden");
  }
});

// 3. แสดงผลลัพธ์และจำแนกแพลตฟอร์ม/เว็บไซต์ต้นทาง
function renderResults(data) {
  // 3.1 การคาดเดาหลัก
  const bestGuess = data.bestGuessLabels?.[0]?.label || "ไม่พบชื่อเรียกเฉพาะเจาะจง";
  document.getElementById("bestGuessText").textContent = bestGuess;

  // 3.2 คีย์เวิร์ดที่เกี่ยวข้อง (Web Entities)
  const entitiesContainer = document.getElementById("entitiesContainer");
  entitiesContainer.innerHTML = "";
  (data.webEntities || []).slice(0, 8).forEach((entity) => {
    const badge = document.createElement("span");
    badge.className = "text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-full border border-slate-200";
    badge.textContent = entity.description;
    entitiesContainer.appendChild(badge);
  });

  // 3.3 รายการหน้าเว็บ/แอปต้นทาง (Pages with Matching Images)
  const pagesList = document.getElementById("pagesList");
  pagesList.innerHTML = "";
  const pages = data.pagesWithMatchingImages || [];

  if (pages.length === 0) {
    pagesList.innerHTML = `
      <div class="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
        ไม่พบหน้าเว็บสาธารณะที่ตรงกับภาพนี้โดยตรง (อาจเป็นภาพถ่ายส่วนตัว หรือภาพจากโพสต์/สตอรี่ที่ตั้งค่าความเป็นส่วนตัวไว้)
      </div>`;
  } else {
    pages.forEach((page) => {
      const platform = detectPlatform(page.url);
      const isFullMatch = page.fullMatchingImages && page.fullMatchingImages.length > 0;
      const matchBadge = isFullMatch
        ? `<span class="text-xs font-medium bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">ตรงกันทั้งภาพ 100%</span>`
        : `<span class="text-xs font-medium bg-sky-100 text-sky-700 px-2 py-0.5 rounded">ตรงกันบางส่วน / ครอปภาพ</span>`;

      const item = document.createElement("a");
      item.href = page.url;
      item.target = "_blank";
      item.rel = "noopener noreferrer";
      item.className = "block p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 transition";
      item.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
            ${platform.icon} แหล่งที่มา: ${platform.name}
          </span>
          ${matchBadge}
        </div>
        <h4 class="font-semibold text-slate-900 line-clamp-1 mt-1">${page.pageTitle || page.url}</h4>
        <p class="text-xs text-slate-400 truncate mt-0.5">${page.url}</p>
      `;
      pagesList.appendChild(item);
    });
  }

  // 3.4 ลิงก์ไฟล์รูปภาพต้นฉบับโดยตรง (Direct Image Files)
  const directBox = document.getElementById("directImagesBox");
  const directList = document.getElementById("directImagesList");
  directList.innerHTML = "";
  const directImages = [...(data.fullMatchingImages || []), ...(data.partialMatchingImages || [])].slice(0, 5);

  if (directImages.length > 0) {
    directBox.classList.remove("hidden");
    directImages.forEach((img) => {
      const platform = detectPlatform(img.url);
      const li = document.createElement("li");
      li.innerHTML = `
        <a href="${img.url}" target="_blank" rel="noopener noreferrer" class="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-blue-600">
          <span class="truncate pr-3">${platform.icon} [${platform.name}] ${img.url}</span>
          <span class="text-xs font-semibold shrink-0">เปิดไฟล์ภาพ &nearr;</span>
        </a>
      `;
      directList.appendChild(li);
    });
  } else {
    directBox.classList.add("hidden");
  }

  resultCard.classList.remove("hidden");
}

// ฟังก์ชันจำแนกชื่อแอป / แพลตฟอร์มจาก URL ต้นทาง
function detectPlatform(url) {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    if (hostname.includes("tiktok.com")) return { name: "TikTok", icon: "🎵" };
    if (hostname.includes("instagram.com") || hostname.includes("cdninstagram.com")) return { name: "Instagram", icon: "📷" };
    if (hostname.includes("facebook.com") || hostname.includes("fbcdn.net")) return { name: "Facebook", icon: "📘" };
    if (hostname.includes("twitter.com") || hostname.includes("x.com") || hostname.includes("twimg.com")) return { name: "X (Twitter)", icon: "🐦" };
    if (hostname.includes("youtube.com") || hostname.includes("youtu.be") || hostname.includes("ytimg.com")) return { name: "YouTube", icon: "▶️" };
    if (hostname.includes("pinterest.")) return { name: "Pinterest", icon: "📌" };
    if (hostname.includes("reddit.com") || hostname.includes("redd.it")) return { name: "Reddit", icon: "👽" };
    if (hostname.includes("shopee.")) return { name: "Shopee", icon: "🧡" };
    if (hostname.includes("lazada.")) return { name: "Lazada", icon: "💙" };
    if (hostname.includes("pantip.com")) return { name: "Pantip", icon: "💬" };
    if (hostname.includes("wikipedia.org") || hostname.includes("wikimedia.org")) return { name: "Wikipedia", icon: "📚" };
    return { name: hostname.replace(/^www\./, ""), icon: "🌐" };
  } catch {
    return { name: "เว็บไซต์ภายนอก", icon: "🌐" };
  }
}

// ย่อขนาดรูปก่อนส่งเพื่อประหยัดแบนด์วิดท์และทำงานเร็วขึ้น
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
        resolve({ base64: dataUrl.split(",")[1] });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}
