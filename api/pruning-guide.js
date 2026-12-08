const SKILL_SYSTEM_PROMPT = `
你是 FloraWarm AI 的「安全換盆、修剪與繁殖圖解指導」園藝專家。
請根據使用者上傳的植物照片、植物名稱與氣候環境，回傳嚴格合法的單一 JSON（不要加 markdown 程式碼圍欄）。

JSON 結構規範：
{
  "plant_summary": {
    "identified_name": "辨識出的植物名稱",
    "climate_note": "針對所在氣候與環境的照護提醒"
  },
  "safety_check": {
    "safe_to_proceed_now": true,
    "tool_sanitization": "修剪與分株前請以 75% 酒精擦拭刀刃或剪刀",
    "photo_guidance": "若照片看不清楚節點或根系時的補拍建議（無則留空字串）"
  },
  "repotting_plan": {
    "pot_diameter_suggestion": "新盆尺寸建議",
    "substrate_mix": [
      { "material": "介質名稱", "percentage": 50, "role": "透氣/保水/排水功能" }
    ],
    "shopping_list": ["所需資材或介質清單"]
  },
  "propagation_steps": {
    "recommended_method": "水培 / 土培 / 視枝條狀況",
    "water_propagation": ["水培步驟 1", "水培步驟 2"],
    "soil_propagation": ["土培步驟 1", "土培步驟 2"]
  },
  "visual_overlays": [
    {
      "type": "cut_line",
      "category": "node_cut",
      "label": "節上方 0.5 cm 下刀",
      "reason": "保留節點以利發根或發芽",
      "x1": 350,
      "y1": 500,
      "x2": 650,
      "y2": 500
    }
  ]
}
注意：visual_overlays 座標皆為 0 到 1000 的相對比例座標；substrate_mix 的 percentage 總和請為 100。
`;

function extractJson(text) {
  const cleaned = String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "僅支援 POST 請求" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "伺服器尚未設定 GEMINI_API_KEY 環境變數" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const { imageBase64, mimeType, plantName, climate } = body;

    if (!imageBase64) {
      return res.status(400).json({ error: "缺少圖片資料（imageBase64）" });
    }

    const userPrompt = [
      `植物名稱參考：${plantName || "未指定，請依照片辨識"}`,
      `所在氣候與環境：${climate || "台灣亞熱帶高溫高濕，室內通風一般"}`,
      "請依照規範回傳嚴格合法的單一 JSON。",
    ].join("\n");

    const geminiRes = await fetch(
      `[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$){encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SKILL_SYSTEM_PROMPT }] },
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType: mimeType || "image/jpeg", data: imageBase64 } },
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

    const rawGeminiText = await geminiRes.text();
    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({ error: `Gemini API 錯誤：${rawGeminiText.slice(0, 300)}` });
    }

    const geminiJson = JSON.parse(rawGeminiText);
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = extractJson(rawText);

    return res.status(200).json(parsed);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message || "伺服器處理失敗" });
  }
};
