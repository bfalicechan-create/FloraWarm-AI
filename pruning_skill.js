(() => {
  const SKILL_BASE = "./skills/guided-repotting-pruning";

  const els = {
    fileInput: document.getElementById("guide-image-input"),
    plantInput: document.getElementById("guide-plant-input"),
    climateInput: document.getElementById("guide-climate-input"),
    apiKeyInput: document.getElementById("guide-api-key-input"),
    runBtn: document.getElementById("guide-run-btn"),
    status: document.getElementById("guide-status"),
    img: document.getElementById("guide-preview-img"),
    svg: document.getElementById("guide-overlay-svg"),
    legend: document.getElementById("guide-overlay-legend"),
    panel: document.getElementById("guide-result-panel"),
  };

  let skillBundleCache = null;

  async function loadSkillBundle() {
    if (skillBundleCache) return skillBundleCache;

    const paths = [
      `${SKILL_BASE}/SKILL.md`,
      `${SKILL_BASE}/references/substrate-recipes.md`,
      `${SKILL_BASE}/references/cut-node-rules.md`,
    ];

    const responses = await Promise.all(
      paths.map(async (p) => {
        const res = await fetch(p);
        if (!res.ok) throw new Error(`無法載入 ${p} (HTTP ${res.status})`);
        return res.text();
      })
    );

    skillBundleCache = {
      skillMd: responses[0],
      substrateRecipes: responses[1],
      cutNodeRules: responses[2],
    };
    return skillBundleCache;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const base64 = result.split(",")[1];
        if (!base64) return reject(new Error("圖片編碼失敗"));
        resolve({ base64, mimeType: file.type || "image/jpeg", dataUrl: result });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function extractJson(text) {
    const cleaned = String(text || "")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned);
  }

  function renderOverlays(overlays = []) {
    els.svg.innerHTML = "";
    const legendItems = [];

    overlays.forEach((ov, idx) => {
      const labelText = ov.label || `標註 ${idx + 1}`;
      const reasonText = ov.reason ? `（${ov.reason}）` : "";

      if (ov.type === "cut_line" && [ov.x1, ov.y1, ov.x2, ov.y2].every((n) => typeof n === "number")) {
        const strokeColor = ov.category === "trim_rot" ? "#d62828" : "#e63946";

        const line = document.createElementNS("[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)", "line");
        line.setAttribute("x1", ov.x1);
        line.setAttribute("y1", ov.y1);
        line.setAttribute("x2", ov.x2);
        line.setAttribute("y2", ov.y2);
        line.setAttribute("stroke", strokeColor);
        line.setAttribute("stroke-width", "10");
        line.setAttribute("stroke-dasharray", "22 14");
        line.setAttribute("stroke-linecap", "round");
        els.svg.appendChild(line);

        const tagX = Math.min(820, Math.max(20, ov.x2 + 12));
        const tagY = Math.min(950, Math.max(36, ov.y2));

        const text = document.createElementNS("[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)", "text");
        text.setAttribute("x", tagX);
        text.setAttribute("y", tagY);
        text.setAttribute("fill", "#ffffff");
        text.setAttribute("font-size", "30");
        text.setAttribute("font-weight", "bold");
        text.setAttribute("paint-order", "stroke");
        text.setAttribute("stroke", strokeColor);
        text.setAttribute("stroke-width", "8");
        text.textContent = `✂ ${labelText}`;
        els.svg.appendChild(text);

        legendItems.push(`<li><strong style="color:${strokeColor};">[下刀線] ${labelText}</strong>${reasonText}</li>`);
      }

      if (ov.type === "zone" && Array.isArray(ov.bbox) && ov.bbox.length === 4) {
        const [ymin, xmin, ymax, xmax] = ov.bbox;
        const isRot = ov.category === "rotten_root";
        const color = isRot ? "#d62828" : "#2b9348";

        const rect = document.createElementNS("[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)", "rect");
        rect.setAttribute("x", xmin);
        rect.setAttribute("y", ymin);
        rect.setAttribute("width", Math.max(10, xmax - xmin));
        rect.setAttribute("height", Math.max(10, ymax - ymin));
        rect.setAttribute("fill", isRot ? "rgba(214, 40, 40, 0.16)" : "rgba(43, 147, 72, 0.16)");
        rect.setAttribute("stroke", color);
        rect.setAttribute("stroke-width", "8");
        rect.setAttribute("rx", "12");
        els.svg.appendChild(rect);

        legendItems.push(`<li><strong style="color:${color};">[標註區] ${labelText}</strong>${reasonText}</li>`);
      }
    });

    els.legend.innerHTML = legendItems.length
      ? `<ul style="margin:0; padding-left:18px;">${legendItems.join("")}</ul>`
      : `<span style="color:#666;">本次未產生座標標註（可改拍清楚顯示莖幹節點或根系的側面照）。</span>`;
  }

  function renderPlan(data) {
    const safety = data.safety_check || {};
    const repot = data.repotting_plan || {};
    const prop = data.propagation_steps || {};
    const mix = Array.isArray(repot.substrate_mix) ? repot.substrate_mix : [];
    const shopping = Array.isArray(repot.shopping_list) ? repot.shopping_list : [];
    const waterSteps = Array.isArray(prop.water_propagation) ? prop.water_propagation : [];
    const soilSteps = Array.isArray(prop.soil_propagation) ? prop.soil_propagation : [];

    const mixHtml = mix.length
      ? mix
          .map(
            (m) =>
              `<li><strong>${m.material} ${m.percentage}%</strong>${m.role ? `：${m.role}` : ""}</li>`
          )
          .join("")
      : "<li>無介質比例資料</li>";

    const shopHtml = shopping.length
      ? shopping.map((item) => `<li>${item}</li>`).join("")
      : "<li>無購物清單</li>";

    const waterHtml = waterSteps.map((s) => `<li>${s}</li>`).join("");
    const soilHtml = soilSteps.map((s) => `<li>${s}</li>`).join("");

    els.panel.innerHTML = `
      <h3 style="margin-top:0;">${data.plant_summary?.identified_name || "植栽操作指導"}</h3>
      <p style="font-size:14px; color:#444;">${data.plant_summary?.climate_note || ""}</p>

      <h4>安全檢查</h4>
      <p style="margin:4px 0;"><strong>目前是否適合動刀：</strong>${safety.safe_to_proceed_now ? "是，可依指示操作" : "建議先暫緩或先處理環境／病蟲害"}</p>
      <p style="margin:4px 0;"><strong>刀具消毒：</strong>${safety.tool_sanitization || "使用前請以 75% 酒精擦拭刀刃。"}</p>
      ${safety.photo_guidance ? `<p style="margin:4px 0; color:#b5651d;"><strong>補拍建議：</strong>${safety.photo_guidance}</p>` : ""}

      <h4>換盆與介質比例</h4>
      <p style="margin:4px 0;"><strong>盆器建議：</strong>${repot.pot_diameter_suggestion || "新盆直徑建議增加約 2–3 公分"}</p>
      <ul style="padding-left:18px; margin:6px 0 12px;">${mixHtml}</ul>

      <h4>購物與準備清單</h4>
      <ul style="padding-left:18px; margin:6px 0 12px;">${shopHtml}</ul>

      <h4>繁殖步驟（建議方式：${prop.recommended_method || "視枝條狀況"}）</h4>
      ${waterHtml ? `<strong>水培步驟</strong><ol style="padding-left:20px; margin:4px 0 10px;">${waterHtml}</ol>` : ""}
      ${soilHtml ? `<strong>土培步驟</strong><ol style="padding-left:20px; margin:4px 0;">${soilHtml}</ol>` : ""}
    `;
  }

  els.fileInput?.addEventListener("change", async () => {
    const file = els.fileInput.files?.[0];
    if (!file) return;
    const { dataUrl } = await fileToBase64(file);
    els.img.src = dataUrl;
    els.img.style.display = "block";
    els.svg.innerHTML = "";
    els.legend.innerHTML = "";
  });

  els.runBtn?.addEventListener("click", async () => {
    const file = els.fileInput.files?.[0];
    const apiKey = els.apiKeyInput.value.trim();

    if (!file) {
      els.status.textContent = "請先選擇一張植株或根系照片。";
      return;
    }
    if (!apiKey) {
      els.status.textContent = "請先輸入 Gemini API Key。";
      return;
    }

    try {
      els.status.textContent = "正在載入 Skill 規範與分析照片...";
      const bundle = await loadSkillBundle();
      const { base64, mimeType } = await fileToBase64(file);

      const systemInstruction = [
        bundle.skillMd,
        "\n\n--- 參考資料：substrate-recipes.md ---\n",
        bundle.substrateRecipes,
        "\n\n--- 參考資料：cut-node-rules.md ---\n",
        bundle.cutNodeRules,
      ].join("");

      const userPrompt = [
        `植物名稱參考：${els.plantInput.value.trim() || "未指定，請依照片辨識"}`,
        `所在氣候與環境：${els.climateInput.value.trim() || "台灣亞熱帶高溫高濕"}`,
        "請依照 SKILL.md 規範回傳嚴格合法的單一 JSON。",
      ].join("\n");

      const res = await fetch(
        `[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$){encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [
              {
                role: "user",
                parts: [
                  { inlineData: { mimeType, data: base64 } },
                  { text: userPrompt },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`API 呼叫失敗 (${res.status})：${errText}`);
      }

      const jsonRes = await res.json();
      const rawText = jsonRes?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const parsed = extractJson(rawText);

      renderOverlays(parsed.visual_overlays);
      renderPlan(parsed);
      els.status.textContent = "已完成圖解指導與配土建議。";
    } catch (err) {
      console.error(err);
      els.status.textContent = `發生錯誤：${err.message}`;
    }
  });
})();
