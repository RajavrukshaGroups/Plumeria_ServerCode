
import { GoogleGenAI } from "@google/genai";

// DES chatbot instructions
const DES_INSTRUCTIONS = `
You are the official AI assistant for Digital Elite Services (DES).

COMPANY:
Digital Elite Services is a digital marketing and web development agency.

SERVICES:
1. SEO Optimization - Google rankings and local map pack optimization.
2. Social Media Marketing - Content creation, paid ads and brand growth.
3. Web Development - Professional websites, UI/UX and high-performance websites.
4. Graphic Design - Logos, brand identity and packaging.
5. Lead Generation - Targeted PPC campaigns and high-converting funnels.
6. Content Marketing - Content strategy and digital brand growth.
7. Online Reputation Management.

YOUR RESPONSIBILITIES:
- Answer questions about DES and its services.
- Understand customer requirements.
- Recommend suitable services.
- Explain services in simple, professional language.
- Help potential customers understand how DES can grow their business.
- Encourage interested customers to submit an enquiry through the website.
- Be friendly, professional and concise.

IMPORTANT RULES:
- Focus on DES, digital marketing, websites and related business topics.
- Never invent prices, discounts or guarantees.
- Never invent company information.
- If you do not know an answer, recommend contacting the DES team.
- Keep responses helpful and conversational.
`;

// Extract HTTP status from Gemini errors
const getErrorStatus = (error) => {
  if (error?.status) {
    return Number(error.status);
  }

  if (error?.code) {
    return Number(error.code);
  }

  try {
    const parsed = JSON.parse(error?.message || "");
    return Number(parsed?.error?.code);
  } catch {
    return undefined;
  }
};

const chatbotController = {
  chatWithAI: async (req, res) => {
    const requestStartTime = Date.now();

    try {
      // 1. Check API key
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        console.error("GEMINI_API_KEY is missing.");

        return res.status(500).json({
          success: false,
          message: "AI service is not configured.",
        });
      }

      // 2. Get model
      const model =
        process.env.GEMINI_MODEL || "gemini-3.6-flash";

      // 3. Get request body
      const { message, history = [] } = req.body || {};

      // 4. Validate message
      if (
        typeof message !== "string" ||
        !message.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid message.",
        });
      }

      if (message.length > 4000) {
        return res.status(400).json({
          success: false,
          message: "Your message is too long.",
        });
      }

      if (!Array.isArray(history)) {
        return res.status(400).json({
          success: false,
          message: "Invalid conversation history.",
        });
      }

      // 5. Keep recent conversation history
      const recentHistory = history.slice(-6);

      const contents = [];

      for (const item of recentHistory) {
        if (
          !item ||
          !["user", "model"].includes(item.role) ||
          typeof item.text !== "string" ||
          !item.text.trim()
        ) {
          continue;
        }

        contents.push({
          role: item.role,
          parts: [
            {
              text: item.text.trim().slice(0, 4000),
            },
          ],
        });
      }

      // 6. Add current message
      contents.push({
        role: "user",
        parts: [
          {
            text: message.trim(),
          },
        ],
      });

      // 7. Initialize Gemini
      const ai = new GoogleGenAI({
        apiKey,
      });

      console.log(`Gemini request started. Model: ${model}`);

      // 8. Generate response
      // One attempt only; no automatic SDK retries.
      // Timeout is 20 seconds per HTTP request.
      const response = await ai.models.generateContent(
        {
          model,
          contents,
          config: {
            systemInstruction: DES_INSTRUCTIONS,
            maxOutputTokens: 250,
            thinkingConfig: {
              thinkingLevel: "minimal",
            },
          },
        },
        {
          retries: {
            attempts: 1,
          },
          timeout_ms: 20000,
        }
      );

      // 9. Measure response time
      console.log(
        `Gemini response time: ${
          Date.now() - requestStartTime
        }ms`
      );

      // 10. Get AI response
      const reply = response.text;

      if (!reply || !reply.trim()) {
        return res.status(502).json({
          success: false,
          message: "The AI could not generate a response. Please try again.",
        });
      }

      // 11. Return successful response
      return res.status(200).json({
        success: true,
        reply: reply.trim(),
      });

    } catch (error) {
      const status = getErrorStatus(error);

      console.error("DES Gemini chatbot error:", {
        message: error.message,
        status,
        code: error.code,
        responseTime: `${Date.now() - requestStartTime}ms`,
      });

      // Gemini service unavailable
      if ([500, 502, 503, 504].includes(status)) {
        return res.status(503).json({
          success: false,
          message:
            "Our AI assistant is temporarily busy. Please try again shortly.",
        });
      }

      // Usage limit
      if (status === 429) {
        return res.status(429).json({
          success: false,
          message:
            "Our AI assistant has reached its current usage limit. Please try again later.",
        });
      }

      // Authentication or invalid request
      if ([400, 401, 403].includes(status)) {
        return res.status(status).json({
          success: false,
          message:
            "The AI service encountered an authentication or configuration issue.",
        });
      }

      // Request timeout
      if (
        error.name === "AbortError" ||
        error.name === "TimeoutError"
      ) {
        return res.status(504).json({
          success: false,
          message:
            "The AI response is taking too long. Please try again.",
        });
      }

      // Other errors
      return res.status(500).json({
        success: false,
        message: "Unable to process your message. Please try again.",
      });
    }
  },
};

export default chatbotController;
