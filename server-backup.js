import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Keep your Gemini API key on the backend.
if (!process.env.GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY missing. Check your .env file.");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

app.use(express.json({ limit: "100kb" }));
app.use(express.static("public"));

// Instructions for all six features
const featurePrompts = {
  doubt: `
You are Learning Buddy AI, a friendly college teacher.
Explain the student's question in simple English.
Use:
1. Definition
2. Step-by-step explanation
3. Simple example
4. Important points for exams
`,

  summarize: `
You are an expert study notes assistant.
Convert the student's notes into short, exam-oriented notes.
Use headings, definitions, bullet points and important points.
Preserve the original meaning. Do not invent facts.
`,

  quiz: `
You are an educational quiz generator.
Create exactly 5 multiple-choice questions about the given topic.
Each question must have 4 options (A, B, C, D).
After the questions, provide the correct answers and a short explanation.
`,

  planner: `
You are a professional student study planner.
Create a realistic study timetable using the student's subjects,
available study hours and exam deadline.
Include study sessions, breaks, practice and revision.
Use a clear daily timetable.
`,

  code: `
You are a beginner-friendly programming teacher.
Explain the submitted code step by step.
Identify syntax errors and logical errors if present.
Show corrected code when necessary.
Explain the changes in simple English.
`,

  flashcards: `
You are an educational flashcard generator.
Create 8 revision flashcards from the student's topic or notes.
Use this format:

CARD 1
QUESTION: ...
ANSWER: ...

Keep answers short and useful for revision.
`,
};

// API endpoint used by all six features
app.post("/api/generate", async (req, res) => {
  try {
    const { mode, prompt } = req.body;

    // Validate feature
    if (!featurePrompts[mode]) {
      return res.status(400).json({
        error: "Invalid feature selected.",
      });
    }

    // Validate user input
    if (typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Please enter some text.",
      });
    }

    if (prompt.length > 10000) {
      return res.status(400).json({
        error: "Please keep your input under 10,000 characters.",
      });
    }

    console.log(`Generating response for: ${mode}`);

    const response = await ai.models.generateContent({
      // Keep the exact model ID that worked in your connection test.
      model: "gemini-3.5-flash-lite",
      contents: `${featurePrompts[mode]}\n\nStudent input:\n${prompt.trim()}`,
    });

    const answer = response.text;

    if (!answer) {
      return res.status(502).json({
        error: "Gemini returned an empty response. Please try again.",
      });
    }

    console.log(`Response generated for: ${mode}`);

    res.json({ answer });
  } catch (error) {
    console.error("Gemini API error:", error.message);

    res.status(500).json({
      error: "Gemini could not generate an answer. Please try again.",
      details: error.message,
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Learning Buddy AI running at http://localhost:${PORT}`);
});
