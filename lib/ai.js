/**
 * ai.js
 * AI API Client for YouTube Safe.
 * Supports Google Gemini or Anthropic Claude.
 */

const AI_CONFIG = {
  GEMINI_ENDPOINT: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent',
  CLAUDE_ENDPOINT: 'https://api.anthropic.com/v1/messages'
};

const ai = {
  /**
   * Analyze a batch of videos using AI
   * @param {Array<{title: string, channel: string}>} videos 
   * @param {Object} options { apiKey, model, strictness }
   */
  analyzeVideos: async (videos, options) => {
    if (!options.apiKey) {
      throw new Error('API Key is required for AI mode');
    }

    const strictnessInstructions = {
      lax: '判定基準は「緩め」です。明らかに有害、暴力的、または性的なもののみを不適切としてください。',
      normal: '判定基準は「普通」です。子どもに悪影響を与える可能性がある過激なもの、不適切な言葉、低品質なものを不適切としてください。',
      strict: '判定基準は「厳しめ」です。わずかでも過激なもの、依存性が高い煽り系、子ども向けでない複雑なテーマ、または少しでも不快感を与える可能性があるものをすべて不適切としてください。'
    };

    const instruction = strictnessInstructions[options.strictness] || strictnessInstructions.normal;

    // batch prompting
    const prompt = `
以下のYouTube動画のタイトルとチャンネル名のリストを分析し、
子ども(不登校児・発達特性児)が見るのに適しているか判定してください。

${instruction}

判定項目: 暴力、過激、性、低品質、煽り、恐怖、依存性が高いもの、暴言。
返信は以下の形式の純粋なJSON配列のみにしてください:
[{"suitable": boolean, "reason": string, "score": 1-5}]

動画リスト:
${videos.map((v, i) => `${i+1}. タイトル: "${v.title}", チャンネル: "${v.channel}"`).join('\n')}
    `;

    try {
      let results;
      if (options.model === 'gemini') {
        results = await ai.callGemini(prompt, options.apiKey);
      } else {
        results = await ai.callClaude(prompt, options.apiKey);
      }

      // Ensure the result is an array and has the correct length
      if (!Array.isArray(results) || results.length === 0) {
        throw new Error('Invalid AI response format');
      }

      // If results are fewer than videos, pad them
      if (results.length < videos.length) {
        for (let i = results.length; i < videos.length; i++) {
          results.push({ suitable: true, reason: 'Missing result', score: 3 });
        }
      }
      return results.slice(0, videos.length);

    } catch (error) {
      console.error('AI Analysis failed:', error);
      return videos.map(() => ({ suitable: true, reason: 'AI Error', score: 3 }));
    }
  },

  callGemini: async (prompt, apiKey) => {
    const response = await fetch(`${AI_CONFIG.GEMINI_ENDPOINT}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });
    if (!response.ok) throw new Error(`Gemini API Error: ${response.status}`);
    const data = await response.json();
    if (!data.candidates || !data.candidates[0].content || !data.candidates[0].content.parts) {
      throw new Error('Unexpected Gemini API response structure');
    }
    const text = data.candidates[0].content.parts[0].text;
    return ai.parseJSON(text);
  },

  callClaude: async (prompt, apiKey) => {
    const response = await fetch(AI_CONFIG.CLAUDE_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (!response.ok) throw new Error(`Claude API Error: ${response.status}`);
    const data = await response.json();
    if (!data.content || !data.content[0]) {
      throw new Error('Unexpected Claude API response structure');
    }
    const text = data.content[0].text;
    return ai.parseJSON(text);
  },

  parseJSON: (text) => {
    try {
      // Find JSON block if AI added conversational text
      const match = text.match(/\[[\s\S]*\]/);
      const jsonStr = match ? match[0] : text;
      const parsed = JSON.parse(jsonStr);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch (e) {
      console.error('Failed to parse AI response:', text);
      return [];
    }
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ai };
} else if (typeof self !== 'undefined') {
  self.YS_AI = { ai };
} else if (typeof window !== 'undefined') {
  window.YS_AI = { ai };
}
