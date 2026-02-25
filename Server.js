// ✅ Import packages
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import fetch from "node-fetch";
import authRoutes from "./routes/authRoutes.js";
import mongoose from "mongoose";
import authMiddleware from "./middleware/authMiddleware.js";


// ✅ Load environment variables from .env file
dotenv.config();

// ✅ Initialize express app
const app = express();
app.use(cors());
app.use(express.json());



mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.log(err));

app.use("/api/auth", authRoutes);


// ✅ Get API key & model from .env
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
// Available models: gemini-2.5-flash, gemini-2.5-pro, gemini-2.0-flash, gemini-flash-latest, gemini-pro-latest
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

// ✅ Construct Gemini API URL
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// ✅ Simple In-Memory Cache (ADD THIS HERE)
const responseCache = {};

// ✅ Default route for checking server
app.get("/", (req, res) => {
  res.send("🚀 AI Career Chatbot Backend is running!");
});

// ✅ Chat API route
app.post("/api/chat", authMiddleware, async (req, res) => {
  const { message } = req.body;

 // ✅ Correct user ID logging (JWT payload contains { id: user._id })
 console.log("👤 User ID:", req.user.id);

  if (!message) {
    return res.status(400).json({ reply: "No message provided." });
  }

  try {

    if (responseCache[message]) {
      console.log("⚡ Returning cached response");
      return res.json({ reply: responseCache[message] });
    }
    // 🔹 Send request to Gemini API
    const response = await fetch(GEMINI_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `You are a friendly and knowledgeable AI career counselor for Class 10 students.
                Only answer questions related to career guidance after Class 10.
                Be concise, supportive, and informative.
                Question: ${message}`,
              },
            ],
          },
        ],
      }),
    });

    // 🔹 Convert API response to JSON
    const data = await response.json();
    console.log("🧠 Gemini API Response:", JSON.stringify(data, null, 2));

    // 🔹 Extract AI reply safely
 if (data.error?.code === 429) {
  return res.json({
    reply: "⚠️ AI service limit reached for today. Please try again later.",
  });
}

//  ✅ Extract AI Response Safely

const reply =
  data?.candidates?.[0]?.content?.parts?.[0]?.text ||
  "Sorry, I couldn’t find an answer.";

    // 🔹 Send AI reply back to frontend
  // ✅ Store in Cache
 
    responseCache[message] = reply;
    res.json({ reply });
  } catch (error) {
    console.error("❌ Gemini API Error:", error);
    res.status(500).json({ reply: "Error connecting to Gemini API." });
  }
});

// ✅ Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

















