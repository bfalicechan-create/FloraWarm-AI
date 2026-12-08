(() => {
  const STORAGE_KEY = "florawarm_care_streak_v1";

  const SYMPTOM_RULES = {
    yellow_leaf: {
      label: "葉片泛黃",
      waterRisk: 25,
      rotRisk: 30,
      sunRisk: 10,
      advice: "檢查盆土是否長期過濕或氮肥不足，泛黃老葉可適度修剪減少養分消耗。"
    },
    brown_tip: {
      label: "葉緣焦枯",
      waterRisk: 35,
      rotRisk: 10,
      sunRisk: 25,
      advice: "台灣室內空調或乾燥環境容易造成葉緣失水，建議提高空氣濕度並避免直吹冷氣或烈日。"
    },
    droopy_stem: {
      label: "枝葉軟垂",
      waterRisk: 40,
      rotRisk: 25,
      sunRisk: 5,
      advice: "先摸表土下約 2～3 公分乾濕度：過乾請透水澆灌，過濕則需注意通風與排水。"
    },
    spot_leaf: {
      label: "葉面斑點",
      waterRisk: 10,
      rotRisk: 35,
      sunRisk: 20,
      advice: "留意葉背是否有蟲害或高濕悶熱造成的病斑，先隔離並擦拭葉面保持通風。"
    }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { streak: 1, lastDoneDate: "", checked: {} };
      return JSON.parse(raw);
    } catch (_) {
      return { streak: 1, lastDoneDate: "", checked: {} };
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function triggerConfetti() {
    if (typeof window.confetti === "function") {
      window.confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
      return;
    }
    const canvas = document.getElementById("fw-confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#5C8D5A", "#C86D51", "#E5A93C", "#88B04B"];
    const pieces = Array.from({ length: 45 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 120,
      r: 4 + Math.random() * 5,
      vy: 2 + Math.random() * 3.5,
      vx: -1.5 + Math.random() * 3,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frames = 0;
    function tick() {
      frames += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      if (frames < 65) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    tick();
  }

  function mountSkill() {
    if (document.getElementById("fw-skill-增强版")) return;
    const state = loadState();
    const todayStr = new Date().toISOString().slice(0, 10);

    const section = document.createElement("section");
    section.id = "fw-skill-增强版";
    section.style.cssText =
      "max-width:960px;margin:24px auto 40px;padding:20px;background:#FFFDF9;border:1px solid #E6D8C5;border-radius:16px;box-shadow:0 6px 20px rgba(92,75,62,0.06);";

    section.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px;">
        <div>
          <h2 style="margin:0;font-size:1.15rem;color:#4A3728;">植栽症狀快篩與每日照護打卡（Skill 增強模組）</h2>
          <p style="margin:4px 0 0;font-size:0.9rem;color:#7A6655;">參考 PlantVillage 症狀分診邏輯與 Canvas 任務回饋設計</p>
        </div>
        <div id="fw-streak-badge" style="background:#EEF5EC;color:#2F5E2E;padding:6px 12px;border-radius:999px;font-weight:600;font-size:0.9rem;">
          連續守護：${state.streak || 1} 天
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;">
        <div style="background:#FAF5EF;padding:14px;border-radius:12px;border:1px solid #ECE0D1;">
          <div style="font-weight:600;color:#4A3728;margin-bottom:8px;">1. 勾選目前觀察到的葉片／植株徵兆</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
            <label style="font-size:0.9rem;cursor:pointer;"><input type="checkbox" class="fw-sym" value="yellow_leaf"> 葉片泛黃</label>
            <label style="font-size:0.9rem;cursor:pointer;"><input type="checkbox" class="fw-sym" value="brown_tip"> 葉緣焦枯</label>
            <label style="font-size:0.9rem;cursor:pointer;"><input type="checkbox" class="fw-sym" value="droopy_stem"> 枝葉軟垂</label>
            <label style="font-size:0.9rem;cursor:pointer;"><input type="checkbox" class="fw-sym" value="spot_leaf"> 葉面斑點</label>
          </div>
          <div id="fw-risk-bars" style="font-size:0.85rem;color:#5C4B3E;line-height:1.6;">尚未勾選徵兆，請點選上方選項查看風險評估。</div>
        </div>

        <div style="background:#FAF5EF;padding:14px;border-radius:12px;border:1px solid #ECE0D1;">
          <div style="font-weight:600;color:#4A3728;margin-bottom:8px;">2. 今日照護任務打卡</div>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:0.9rem;" id="fw-tasks">
            <label style="cursor:pointer;"><input type="checkbox" data-task="moisture"> 檢查表土乾濕度（不積水）</label>
            <label style="cursor:pointer;"><input type="checkbox" data-task="light"> 確認光照角度（避免正午直曬）</label>
            <label style="cursor:pointer;"><input type="checkbox" data-task="airflow"> 保持室內通風與葉面清潔</label>
          </div>
          <div id="fw-task-status" style="margin-top:10px;font-size:0.85rem;color:#2F5E2E;font-weight:600;"></div>
        </div>
      </div>
    `;

    const confettiCanvas = document.createElement("canvas");
    confettiCanvas.id = "fw-confetti-canvas";
    confettiCanvas.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;";

    document.body.appendChild(section);
    document.body.appendChild(confettiCanvas);

    const symBoxes = Array.from(section.querySelectorAll(".fw-sym"));
    const riskBox = section.querySelector("#fw-risk-bars");

    function updateSymptoms() {
      const checked = symBoxes.filter((b) => b.checked).map((b) => b.value);
      if (checked.length === 0) {
        riskBox.innerHTML = "尚未勾選徵兆，請點選上方選項查看風險評估。";
        return;
      }
      let water = 10, rot = 10, sun = 10;
      const tips = [];
      checked.forEach((key) => {
        const r = SYMPTOM_RULES[key];
        if (!r) return;
        water = Math.min(95, water + r.waterRisk);
        rot = Math.min(95, rot + r.rotRisk);
        sun = Math.min(95, sun + r.sunRisk);
        tips.push(`• <b>${r.label}</b>：${r.advice}`);
      });
      riskBox.innerHTML = `
        <div>缺水風險：<b>${water}%</b>｜過濕/爛根風險：<b>${rot}%</b>｜光照/環境風險：<b>${sun}%</b></div>
        <div style="margin-top:6px;">${tips.join("<br>")}</div>
      `;
    }

    symBoxes.forEach((b) => b.addEventListener("change", updateSymptoms));

    const taskBoxes = Array.from(section.querySelectorAll("#fw-tasks input[type='checkbox']"));
    const taskStatus = section.querySelector("#fw-task-status");
    const badge = section.querySelector("#fw-streak-badge");

    taskBoxes.forEach((tb) => {
      const key = tb.getAttribute("data-task");
      tb.checked = Boolean(state.checked && state.checked[key]);
      tb.addEventListener("change", () => {
        state.checked = state.checked || {};
        state.checked[key] = tb.checked;
        const allDone = taskBoxes.every((x) => x.checked);
        if (allDone) {
          if (state.lastDoneDate !== todayStr) {
            state.streak = (state.streak || 1) + 1;
            state.lastDoneDate = todayStr;
          }
          badge.textContent = `連續守護：${state.streak} 天`;
          taskStatus.textContent = "今日照護任務全部完成！植栽狀態已更新。";
          triggerConfetti();
        } else {
          taskStatus.textContent = `已完成 ${taskBoxes.filter((x) => x.checked).length} / ${taskBoxes.length} 項`;
        }
        saveState(state);
      });
    });

    if (taskBoxes.every((x) => x.checked)) {
      taskStatus.textContent = "今日照護任務全部完成！";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountSkill);
  } else {
    mountSkill();
  }
})();
