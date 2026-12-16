// ⚠️ ใส่ URL ของ Cloudflare Worker (ถ้ายังไม่มีให้ปล่อยไว้แบบนี้ก่อน ตัวอย่าง 3 ชุดแรกจะยังเล่นได้ปกติ)
const WORKER_URL = "https://your-worker-name.your-subdomain.workers.dev";

// ชุดข้อมูลแบบฝึกหัดพื้นฐาน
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

let currentTopic = "animals";
let connections = [];
let isDrawing = false;
let activeLeftId = null;
let tempLine = null;
let isChecked = false;

// รอให้ HTML โหลดเสร็จสมบูรณ์ก่อนเริ่มทำงาน
document.addEventListener("DOMContentLoaded", () => {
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

  // ปุ่มสร้างโจทย์ด้วย AI (ป้องกัน Error กรณีไม่มี Element ในหน้าเว็บ)
  const aiTopicInput = document.getElementById("aiTopicInput");
  const generateAiBtn = document.getElementById("generateAiBtn");

  if (generateAiBtn && aiTopicInput) {
    generateAiBtn.addEventListener("click", async () => {
      const topic = aiTopicInput.value.trim();
      if (!topic) return alert("กรุณาพิมพ์หัวข้อที่ต้องการให้ AI สร้างโจทย์ก่อนครับ");

      generateAiBtn.disabled = true;
      generateAiBtn.textContent = "⏳ กำลังสร้างโจทย์...";

      try {
        const res = await fetch(WORKER_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, gradeLevel: "ประถมศึกษา" }),
        });

        const newWorksheet = await res.json();
        if (!res.ok) throw new Error(newWorksheet.error || "สร้างใบงานไม่สำเร็จ");

        WORKSHEETS["ai_custom"] = newWorksheet;
        currentTopic = "ai_custom";
        initWorksheet("ai_custom");
      } catch (err) {
        alert("เกิดข้อผิดพลาด: " + err.message);
      } finally {
        generateAiBtn.disabled = false;
        generateAiBtn.textContent = "🪄 สร้างใบงาน";
      }
    });
  }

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
    scoreText.textContent = `${score} / ${total}`;
    showAnswerBtn.classList.remove("hidden");
    renderAllLines();
  });

  // ปุ่มดูเฉลย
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

  // สร้างกระดานใบงาน
  function initWorksheet(topicKey) {
    const data = WORKSHEETS[topicKey];
    if (!data) return;

    document.getElementById("worksheetTitle").textContent = data.title;
    document.getElementById("worksheetInstruction").textContent = data.instruction;

    connections = [];
    isChecked = false;
    scoreBadge.classList.add("hidden");
    showAnswerBtn.classList.add("hidden");

    // ฝั่งซ้าย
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

    // ฝั่งขวา (สลับลำดับ)
    const shuffledRight = [...data.pairs].sort(() => Math.random() - 0.5);
    rightColumn.innerHTML = "";
    shuffledRight.forEach((item) => {
      const card = document.createElement("div");
      card.className = "relative flex items-center justify-between bg-sky-50 border-2 border-sky-200 rounded-2xl p-3 sm:p-4 shadow-xs hover:border-sky-400 transition";
      card.innerHTML = `
        <div data-side="right" data-id="${item.id}"
          class="dot-anchor w-5 h-5 rounded-full bg-sky-500 border-4 border-white shadow cursor-crosshair shrink-0 -ml-6 sm:-ml-7">
        </div>
        <span class="font-bold text-slate-800 text-sm sm:text-base text-right w-full pl-2">${item.rightText}</span>
      `;
      rightColumn.appendChild(card);
    });

    attachDragEvents();
    renderAllLines();
  }

  function attachDragEvents() {
    const leftDots = document.querySelectorAll('[data-side="left"]');
    leftDots.forEach((dot) => {
      const startDrag = (e) => {
        if (isChecked) return;
        e.preventDefault();
        isDrawing = true;
        activeLeftId = dot.dataset.id;

        connections = connections.filter((c) => c.leftId !== activeLeftId);
        renderAllLines();

        const startPos = getDotCenter(dot);
        tempLine = createSvgLine(startPos.x, startPos.y, startPos.x, startPos.y, "#f97316", true);
        lineCanvas.appendChild(tempLine);
      };

      dot.addEventListener("mousedown", startDrag);
      dot.addEventListener("touchstart", startDrag, { passive: false });
    });
  }

  function handleMove(e) {
    if (!isDrawing || !tempLine) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const boardRect = boardContainer.getBoundingClientRect();

    tempLine.setAttribute("x2", clientX - boardRect.left);
    tempLine.setAttribute("y2", clientY - boardRect.top);
  }

  function handleEnd(e) {
    if (!isDrawing) return;
    isDrawing = false;

    if (tempLine) {
      tempLine.remove();
      tempLine = null;
    }

    const clientX = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
    const clientY = e.changedTouches ? e.changedTouches[0].clientY : e.clientY;

    const rightDots = document.querySelectorAll('[data-side="right"]');
    let matchedRightId = null;

    rightDots.forEach((rDot) => {
      const rect = rDot.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const distance = Math.hypot(clientX - centerX, clientY - centerY);
      if (distance <= 28) {
        matchedRightId = rDot.dataset.id;
      }
    });

    if (matchedRightId && activeLeftId) {
      connections = connections.filter((c) => c.rightId !== matchedRightId);
      connections.push({ leftId: activeLeftId, rightId: matchedRightId, status: "pending" });
    }

    activeLeftId = null;
    renderAllLines();
  }

  window.addEventListener("mousemove", handleMove);
  window.addEventListener("touchmove", handleMove, { passive: false });
  window.addEventListener("mouseup", handleEnd);
  window.addEventListener("touchend", handleEnd);
  window.addEventListener("resize", renderAllLines);

  function renderAllLines() {
    lineCanvas.innerHTML = "";

    connections.forEach((conn, index) => {
      const leftDot = document.querySelector(`[data-side="left"][data-id="${conn.leftId}"]`);
      const rightDot = document.querySelector(`[data-side="right"][data-id="${conn.rightId}"]`);
      if (!leftDot || !rightDot) return;

      const p1 = getDotCenter(leftDot);
      const p2 = getDotCenter(rightDot);

      let strokeColor = "#6366f1";
      if (conn.status === "correct") strokeColor = "#10b981";
      if (conn.status === "wrong") strokeColor = "#ef4444";

      const line = createSvgLine(p1.x, p1.y, p2.x, p2.y, strokeColor, false);
      line.style.pointerEvents = "stroke";
      line.style.cursor = "pointer";
      line.addEventListener("click", () => {
        if (isChecked) return;
        connections.splice(index, 1);
        renderAllLines();
      });

      lineCanvas.appendChild(line);
    });
  }

  function getDotCenter(dotEl) {
    const boardRect = boardContainer.getBoundingClientRect();
    const dotRect = dotEl.getBoundingClientRect();
    return {
      x: dotRect.left - boardRect.left + dotRect.width / 2,
      y: dotRect.top - boardRect.top + dotRect.height / 2,
    };
  }

  function createSvgLine(x1, y1, x2, y2, color, isDashed) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", x1);
    line.setAttribute("y1", y1);
    line.setAttribute("x2", x2);
    line.setAttribute("y2", y2);
    line.setAttribute("stroke", color);
    line.setAttribute("stroke-width", "4");
    line.setAttribute("stroke-linecap", "round");
    if (isDashed) {
      line.setAttribute("stroke-dasharray", "6,6");
    }
    return line;
  }

  // เรียกสร้างแบบฝึกหัดชุดแรกทันทีที่เปิดหน้าเว็บ
  initWorksheet(currentTopic);
});
