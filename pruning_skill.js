(() => {
  const els = {
    fileInput: document.getElementById("guide-image-input"),
    fileName: document.getElementById("guide-file-name"),
    plantInput: document.getElementById("guide-plant-input"),
    climateInput: document.getElementById("guide-climate-input"),
    runBtn: document.getElementById("guide-run-btn"),
    status: document.getElementById("guide-status"),
    img: document.getElementById("guide-preview-img"),
    svg: document.getElementById("guide-overlay-svg"),
    legend: document.getElementById("guide-overlay-legend"),
    panel: document.getElementById("guide-result-panel"),
  };

  function setStatus(msg, isError = false) {
    if (!els.status) return;
    els.status.textContent = msg;
    els.status.style.color = isError ? "#c1121f" : "#1b4332";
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
      reader.onerror = () => reject(new Error("讀取檔案失敗"));
      reader.readAsDataURL(file);
    });
  }

  function renderOverlays(overlays = []) {
    els.svg.innerHTML = "";
    const legendItems = [];

    overlays.forEach((ov, idx) => {
      const labelText = ov.label || `標註 ${idx + 1}`;
      const reasonText = ov.reason ? `（${ov.reason}）` : "";

      if (ov.type === "cut_line" && [ov.x1, ov.y1, ov.x2, ov.y2].every((n) => typeof n === "number")) {
        const strokeColor = ov.category === "trim_rot" ? "#d62828" : "#e63946";

        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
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

        const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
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

        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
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
      ? mix.map((m) => `<li><strong>${m.material} ${m.percentage}%</strong>${m.role ? `：${m.role}` : ""}</li>`).join("")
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
    if (els.fileName) els.fileName.textContent = file.name;
    try {
      const { dataUrl } = await fileToBase64(file);
      els.img.src = dataUrl;
      els.img.style.display = "block";
      els.svg.innerHTML = "";
      els.legend.innerHTML = "";
      setStatus(`已載入照片「${file.name}」，可按「產生圖解指導」。`);
    } catch (err) {
      setStatus(`預覽失敗：${err.message}`, true);
    }
  });

  els.runBtn?.addEventListener("click", async () => {
    const file = els.fileInput?.files?.[0];
    if (!file) {
      setStatus("請先點選左側「選擇植株照片」。", true);
      return;
    }

    els.runBtn.disabled = true;
    els.runBtn.style.opacity = "0.65";
    setStatus("正在送出照片至 /api/pruning-guide 分析，請稍候...");

    try {
      const { base64, mimeType } = await fileToBase64(file);
      const res = await fetch("/api/pruning-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          plantName: els.plantInput?.value.trim() || "",
          climate: els.climateInput?.value.trim() || "",
        }),
      });

      const rawText = await res.text();
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`後端回傳非 JSON（HTTP ${res.status}）：${rawText.slice(0, 120)}`);
      }

      if (!res.ok) {
        throw new Error(data.error || `請求失敗 (HTTP ${res.status})`);
      }

      renderOverlays(data.visual_overlays);
      renderPlan(data);
      setStatus("已完成圖解指導與配土建議。");
    } catch (err) {
      console.error(err);
      setStatus(`發生錯誤：${err.message}`, true);
    } finally {
      els.runBtn.disabled = false;
      els.runBtn.style.opacity = "1";
    }
  });
})();
