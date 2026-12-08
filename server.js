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
// Interactive Quiz API
app.post("/api/quiz", async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "Please enter a quiz topic." });
    }

    if (prompt.length > 10000) {
      return res.status(400).json({ error: "Input is too long." });
    }

    const quizPrompt = `
Create a quiz about: ${prompt}

Return ONLY valid JSON. Do not use Markdown or code fences.

Use exactly this structure:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Short explanation of the correct answer."
    }
  ]
}

Rules:
- Generate exactly 5 questions.
- Every question must have exactly 4 options.
- correctAnswer must be a number from 0 to 3.
- Only one option must be correct.
- Keep questions educational and factually accurate.
- Include a short explanation for every answer.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: quizPrompt,
    });

    let text = response.text.trim();

    // Remove Markdown code fences if Gemini adds them.
    text = text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
    text = text.replace(/\s*```$/, "");

    const quiz = JSON.parse(text);

    // Basic validation before sending the quiz to the browser.
    if (!Array.isArray(quiz.questions) || quiz.questions.length !== 5) {
      throw new Error("Gemini returned an invalid quiz.");
    }

    for (const q of quiz.questions) {
      if (
        typeof q.question !== "string" ||
        !Array.isArray(q.options) ||
        q.options.length !== 4 ||
        !Number.isInteger(q.correctAnswer) ||
        q.correctAnswer < 0 ||
        q.correctAnswer > 3 ||
        typeof q.explanation !== "string"
      ) {
        throw new Error("Gemini returned an invalid question.");
      }
    }

    res.json({ quiz });
  } catch (error) {
    console.error("Quiz error:", error);
    res.status(500).json({
      error: "Could not generate the quiz. Please try again.",
    });
  }
});

// Interactive Flashcards API
app.post("/api/flashcards", async (req, res) => {
  try {
    console.log("FLASHCARDS API ROUTE REACHED");
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Please enter a flashcard topic.",
      });
    }

    if (prompt.length > 10000) {
      return res.status(400).json({
        error: "Input is too long.",
      });
    }

    const flashcardPrompt = `
Create 10 educational flashcards about: ${prompt}

Return ONLY valid JSON. Do not use Markdown or code fences.

Use exactly this structure:
{
  "cards": [
    {
      "question": "A short question",
      "answer": "A clear and useful answer"
    }
  ]
}

Rules:
- Generate exactly 10 flashcards.
- Every card must have a question and answer.
- Keep the answers short and easy to understand.
- Make the content educational and accurate.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: flashcardPrompt,
    });

    let text = response.text.trim();

    // Remove Markdown code fences if Gemini adds them.
    text = text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
    text = text.replace(/\s*```$/, "");

    const flashcards = JSON.parse(text);

    if (!Array.isArray(flashcards.cards) || flashcards.cards.length !== 10) {
      throw new Error("Invalid flashcards returned by Gemini.");
    }

    for (const card of flashcards.cards) {
      if (
        typeof card.question !== "string" ||
        typeof card.answer !== "string" ||
        !card.question.trim() ||
        !card.answer.trim()
      ) {
        throw new Error("Invalid flashcard format.");
      }
    }

    res.json({ flashcards });
  } catch (error) {
    console.error("Flashcards error:", error);

    res.status(500).json({
      error: "Could not generate flashcards. Please try again.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Learning Buddy AI running at http://localhost:${PORT}`);
});
