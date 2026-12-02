
import express from "express";
import rateLimit from "express-rate-limit";

import mailController from "../../controller/digitalEliteController/digitalEliteController.js";
import chatbotController from "../../controller/digitalEliteController/chatbotController.js";

const router = express.Router();

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many messages. Please try again later.",
  },
});

router.post("/sendMail", mailController.sendMail);

router.post("/enquiry", mailController.sendEnquiry);

router.post("/chatbot", chatLimiter, chatbotController.chatWithAI);

export default router;