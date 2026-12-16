// ชุดข้อมูลแบบฝึกหัด (ครูสามารถเพิ่มโจทย์หรือเปลี่ยนเป็นลิงก์รูปภาพ <img> ได้ตามต้องการ)
const WORKSHEETS = {
  animals: {
    title: "✏️ ใบงานที่ 1: โยงเส้นจับคู่ภาพสัตว์กับคำศัพท์",
    instruction: "คำชี้แจง: ให้นักเรียนลากเส้นจากภาพสัตว์ฝั่งซ้าย ไปยังคำศัพท์ภาษาอังกฤษฝั่งขวาให้ถูกต้อง",
    pairs: [
      { id: "1", leftIcon: "🐘", leftText: "ช้าง", rightText: "Elephant" },
      { id: "2", leftIcon: "🦒", leftText: "ยีราฟ", rightText: "Giraffe" },
      { id: "3", leftIcon: "🐊", leftText: "จระเข้", rightText: "Crocodile" },
      { id: "4", leftIcon: "🐇", leftText: "กระต่าย", rightText: "Rabbit" },
      { id: "5", leftIcon: "🐢", leftText: "เต่า", rightText: "Turtle" },
    ],
  },
  fruits: {
    title: "🍎 ใบงานที่ 2: โยงเส้นจับคู่ผลไม้กับวิตามินเด่น",
    instruction: "คำชี้แจง: ให้นักเรียนลากเส้นจับคู่ผลไม้ฝั่งซ้าย กับประโยชน์ที่สัมพันธ์กัน",
    pairs: [
      { id: "1", leftIcon: "🍊", leftText: "ส้มเขียวหวาน", rightText: "วิตามินซีสูง ป้องกันหวัด" },
      { id: "2", leftIcon: "🍌", leftText: "กล้วยหอม", rightText: "โพแทสเซียมสูง ให้พลังงาน" },
      { id: "3", leftIcon: "🍉", leftText: "แตงโม", rightText: "มีน้ำมาก ช่วยดับกระหาย" },
      { id: "4", leftIcon: "🥑", leftText: "อะโวคาโด", rightText: "ไขมันดี บำรุงหัวใจ" },
      { id: "5", leftIcon: "🫐", leftText: "บลูเบอร์รี", rightText: "สารต้านอนุมูลอิสระ บำรุงสายตา" },
    ],
  },
  provinces: {
    title: "🗺️ ใบงานที่ 3: โยงเส้นจับคู่สถานที่สำคัญกับจังหวัด",
    instruction: "คำชี้แจง: ให้นักเรียนลากเส้นจับคู่สถานที่ท่องเที่ยวฝั่งซ้าย กับจังหวัดที่ตั้งฝั่งขวา",
    pairs: [
      { id: "1", leftIcon: "🏛️", leftText: "วัดร่องขุ่น", rightText: "จังหวัดเชียงราย" },
      { id: "2", leftIcon: "⛰️", leftText: "ภูกระดึง", rightText: "จังหวัดเลย" },
      { id: "3", leftIcon: "🛕", leftText: "พระธาตุพนม", rightText: "จังหวัดนครพนม" },
      { id: "4", leftIcon: "🏝️", leftText: "เกาะพีพี", rightText: "จังหวัดกระบี่" },
      { id: "5", leftIcon: "🏯", leftText: "ปราสาทหินพนมรุ้ง", rightText: "จังหวัดบุรีรัมย์" },
    ],
  },
};

// ตัวแปรสถานะของกระดาน
let currentTopic = "animals";
let connections = []; // เก็บเส้นที่ผู้เรียนลาก [{ leftId, rightId, status }]
let isDrawing = false;
let activeLeftId = null;
let tempLine = null;
let isChecked = false;

// DOM Elements
const boardContainer = document.getElementById("boardContainer");
const lineCanvas = document.getElementById("lineCanvas");
const leftColumn = document.getElementById("leftColumn");
const rightColumn = document.getElementById("rightColumn");
const topicSelect = document.getElementById("topicSelect");
const checkBtn = document.getElementById("checkBtn");
const resetBtn = document.getElementById("resetBtn");
const showAnswerBtn = document.getElementById("showAnswerBtn");
const scoreBadge = document.getElementById("scoreBadge");
const scoreText = document.getElementById("scoreText");

// เริ่มต้นโหลดใบงาน
initWorksheet(currentTopic);

// เปลี่ยนชุดแบบฝึกหัด
topicSelect.addEventListener("change", (e) => {
  currentTopic = e.target.value;
  initWorksheet(currentTopic);
});

// ปุ่มเริ่มใหม่ / สลับข้อ
resetBtn.addEventListener("click", () => {
  initWorksheet(currentTopic);
});

// ปุ่มตรวจคำตอบ
checkBtn.addEventListener("click", () => {
  const total = WORKSHEETS[currentTopic].pairs.length;
  let score = 0;

  connections.forEach((conn) => {
    if (conn.leftId === conn.rightId) {
      conn.status = "correct";
      score++;
    } else {
      conn.status = "wrong";
    }
  });

  isChecked = true;
  scoreBadge.classList.remove("hidden");
  scoreText.textContent = `${score} /${total}`;
  showAnswerBtn.classList.remove("hidden");
  renderAllLines();
});

// ปุ่มแสดงเฉลยทั้งหมด
showAnswerBtn.addEventListener("click", () => {
  const pairs = WORKSHEETS[currentTopic].pairs;
  connections = pairs.map((p) => ({
    leftId: p.id,
    rightId: p.id,
    status: "correct",
  }));
  isChecked = true;
  renderAllLines();
});

// สร้างกระดานใบงานและสลับลำดับฝั่งขวา
function initWorksheet(topicKey) {
  const data = WORKSHEETS[topicKey];
  document.getElementById("worksheetTitle").textContent = data.title;
  document.getElementById("worksheetInstruction").textContent = data.instruction;

  connections = [];
  isChecked = false;
  scoreBadge.classList.add("hidden");
  showAnswerBtn.classList.add("hidden");

  // สร้างฝั่งซ้าย (เรียงตามปกติ)
  leftColumn.innerHTML = "";
  data.pairs.forEach((item) => {
    const card = document.createElement("div");
    card.className = "relative flex items-center justify-between bg-orange-50 border-2 border-orange-200 rounded-2xl p-3 sm:p-4 shadow-xs hover:border-orange-400 transition";
    card.innerHTML = `
      <div class="flex items-center gap-3">
        <span class="text-3xl sm:text-4xl bg-white p-2 rounded-xl shadow-2xs">${item.leftIcon}</span>
        <span class="font-bold text-slate-800 text-sm sm:text-base">${item.leftText}</span>
      </div>
      <div data-side="left" data-id="${item.id}"
        class="dot-anchor w-5 h-5 rounded-full bg-orange-500 border-4 border-white shadow cursor-crosshair shrink-0 -mr-6 sm:-mr-7">
      </div>
    `;
    leftColumn.appendChild(card);
  });

  // สร้างฝั่งขวา (สุ่มสลับลำดับไม่ให้ตรงกับฝั่งซ้าย)
  const shuffledRight = [...data.pairs].sort(() => Math.random() - 0.5);
  rightColumn.innerHTML = "";
  shuffledRight.forEach((item) => {
    const card = document.createElement("div");
    card.className = "relative flex items-center justify-between bg-sky-50 border-2 border-sky-200 rounded-2xl p-3 sm:p-4 shadow-xs hover:border-sky-400 transition";
    card.innerHTML = `
      <div data-side="right" data-id="${item.id}"
        class
