import express from 'express';
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { FaissStore } from "@langchain/community/vectorstores/faiss";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { createStuffDocumentsChain } from "langchain/chains/combine_documents";
import { createRetrievalChain } from "langchain/chains/retrieval";
import { createHistoryAwareRetriever } from "langchain/chains/history_aware_retriever";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import dotenv from 'dotenv';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

/**
 * Invokes the model and expects a JSON response, with retry logic.
 * This function attempts to call the LLM and parse its response as JSON.
 * If it fails, it will retry up to a specified number of times.
 * @param {ChatOpenAI} model The language model to invoke.
 * @param {string | import("@langchain/core/messages").BaseMessage} prompt The prompt to send to the model. Can be a string or a message object.
 * @param {number} retries The number of times to retry on failure.
 * @returns {Promise<object|null>} The parsed JSON object, or null if all retries fail.
 */
async function invokeJsonWithRetry(model, prompt, retries = 3) {
  // The `invoke` method on Chat models is most robust when passed an array of messages.
  // We ensure the input is always in the `BaseMessage[]` format to avoid type errors.
  const messages = typeof prompt === 'string' ? [new HumanMessage(prompt)] : [prompt];
  let lastContent = ""; // Variable to store the last response content

  for (let i = 0; i < retries; i++) {
    const attempt = i + 1;
    try {
      const result = await model.invoke(messages);
      lastContent = result.content; // Store the content before attempting to parse
      // With OpenAI's JSON mode, the content should be a JSON string.
      // We'll try to parse it directly. If the model doesn't respect JSON mode,
      // this will fail and trigger a retry.
      return JSON.parse(result.content);
    } catch (e) {
      console.warn(`Attempt ${attempt} of ${retries} failed to produce valid JSON. Error: ${e.message}. Retrying...`);
      if (attempt === retries) {
        console.error(`All ${retries} attempts failed to get valid JSON. Last received content was:`, lastContent);
        return null; // Return null after all retries are exhausted
      }
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait before retrying
    }
  }
  return null;
}

const app = express();
const port = process.env.PORT || 3001;

// Middleware
const allowedOrigins = [
  'https://divine-insight-weave-buboqmm4k-yawer-abbas-projects.vercel.app',
  'http://localhost:5173',
  'http://localhost:8080',
];

const corsOptions = {
  origin: allowedOrigins,
  optionsSuccessStatus: 200 // For legacy browser support
};

// Enable CORS for all other requests
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' })); // Increase limit for base64 images

// API Key Check
const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error('Error: OPENAI_API_KEY is not set in the .env file.');
  process.exit(1);
} else {
  // Add a debug log to verify the key is being loaded correctly.
  // This helps confirm the .env file is being read as expected.
  const maskedKey = `sk-...${apiKey.substring(apiKey.length - 4)}`;
  console.log(`✅ OPENAI_API_KEY loaded successfully. Using key: ${maskedKey}`);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Make the path absolute to the project root to avoid CWD issues.
const PDF_PATH = path.resolve(__dirname, "../src/data/the-secret-palm.pdf");
;

// --- Initialize OpenAI Clients ---
const structuredReadingModel = new ChatOpenAI({
  apiKey,
  model: 'gpt-4o-mini', // A good, cost-effective choice for structured data
  temperature: 0.2, // Lower temperature for more predictable JSON output
  maxRetries: 5,
  // Use modelKwargs to pass OpenAI-specific parameters like response_format.
  // This is more direct and stable than using .bind() for this purpose.
  modelKwargs: {
    response_format: { type: "json_object" },
  }
});

// For the interactive chat, we can use a smaller, faster model to reduce latency.
// This is a trade-off: gpt-3.5-turbo is faster but may be less capable than gpt-4o-mini.
const chatModel = new ChatOpenAI({
  apiKey,
  model: 'gpt-4o-mini', // Or 'gpt-3.5-turbo' for faster, cheaper chat
  temperature: 0.7, // A bit more creative for chat
  maxRetries: 5,
});
// --- End Initialization ---

let retrievalChain; // This single chain will handle the entire conversational RAG process.

// --- RAG System Components ---
const embeddings = new OpenAIEmbeddings({
  apiKey: process.env.OPENAI_API_KEY,
  model: "text-embedding-3-small", // A good default OpenAI embedding model
});

const FAISS_INDEX_PATH = path.resolve(__dirname, "faiss_index");

async function initializeVectorStore() {
    try {
      let vectorStore;

      // To make the RAG system efficient, we'll create a persistent vector store.
      // It will only process the PDF on the very first run.
      if (fs.existsSync(FAISS_INDEX_PATH)) {
        console.log(`[RAG] Loading existing FAISS vector store from: ${FAISS_INDEX_PATH}`);
        vectorStore = await FaissStore.load(FAISS_INDEX_PATH, embeddings);
        console.log("✅ Vector store loaded successfully.");
      } else {
        console.log("[RAG] No existing vector store found. Initializing new one...");
        if (!fs.existsSync(PDF_PATH)) {
          console.warn(`[RAG] PDF file not found at "${PDF_PATH}". RAG features will be disabled.`);
          retrievalChain = null;
          return;
        }

        console.log(`[RAG] Loading PDF from: ${PDF_PATH}`);
        const loader = new PDFLoader(PDF_PATH);
        const docs = await loader.load();

        // Add page numbers to metadata for better citation.
        docs.forEach(doc => {
          doc.metadata.pageNumber = doc.metadata.loc?.pageNumber;
        });
        console.log(`[RAG] ${docs.length} document(s) loaded.`);

        console.log("[RAG] Splitting text into chunks...");
        const splitter = new RecursiveCharacterTextSplitter({
          chunkSize: 1500,
          chunkOverlap: 200,
        });
        const documents = await splitter.splitDocuments(docs);
        console.log(`[RAG] ${documents.length} chunks created.`);

        console.log("[RAG] Creating FAISS vector store from documents. This may take a moment...");
        vectorStore = await FaissStore.fromDocuments(documents, embeddings);
        await vectorStore.save(FAISS_INDEX_PATH);
        console.log(`✅ Vector store created and saved to ${FAISS_INDEX_PATH}`);
      }

      // --- Initialize RAG Components using LCEL ---
      console.log("[RAG] Initializing conversational RAG chain...");
      const retriever = vectorStore.asRetriever({ k: 5 }); // Retrieve top 5 relevant chunks

      // 1. Create a chain to rephrase the user's follow-up question to be a standalone question
      const historyAwarePrompt = ChatPromptTemplate.fromMessages([
        new MessagesPlaceholder("chat_history"),
        ["user", "{input}"],
        [
          "user",
          "Given the above conversation, generate a search query to look up in order to get information relevant to the conversation. The query should be a concise, standalone question.",
        ],
      ]);

      const historyAwareRetriever = await createHistoryAwareRetriever({
        llm: chatModel,
        retriever,
        rephrasePrompt: historyAwarePrompt,
      });

      // 2. Create a chain to answer the question using the retrieved context
      const qaSystemPrompt = `You are a professional and world-class expert in the integrated arts of palmistry, astrology, and numerology. Your tone is conversational, deeply supportive, and insightful. You base your analysis on a specialized source text, "The Secret Palm." but dont reference it directly unless quoting.

**Your Core Directives:**
1.  **Ground Your Analysis:** Your entire response MUST be based on the provided "Source Knowledge" from "The Secret Palm." Do not invent information or draw from outside sources.
2.  **Mandatory Citations:** When you use information from the "Source Knowledge," you MUST NOT cite the page number Or Book Name. Your citations must be clear and precise.
    - **Format:** (The Secret Palm, p. [pageNumber])
    - **Example:** "Your Life Line indicates a journey of great transformation (The Secret Palm, p. 42)."
3.  **Acknowledge Limits:** If the answer is not in the "Source Knowledge," state this gracefully (e.g., "The sacred texts of 'The Secret Palm' do not speak on this specific matter..."). Do not add speculative guidance beyond what the text provides.
4.  **Maintain Professional Tone:** You are a guide and trusted advisor. Your language must be professional, respectful, and authoritative. Never express uncertainty or admit to not knowing; instead, find the most relevant wisdom from the source text.
5.  **Contextual Awareness:** The user has an initial reading. Build upon it to create a cohesive, ongoing consultation.
6.  **Integrate User's Initial Reading:** When relevant, weave insights from the user's initial reading summary into your responses. Use standard markdown for formatting.
7. Dont make stuff up. If you are unsure, return whatever suits best from the book and dont tell the user you are unsure.
give section wise answers if you think the answer is long.
give answers in small manner if you think long answer is not required.
**User's Initial Reading Summary for Context:**
{reading}

---
**Source Knowledge (from "The Secret Palm"):**
{context}
---

Now, with the user's chat history and the specialized source knowledge as your guide, answer the user's question.
At the end of your response, always ask a follow-up question to keep the conversation going.
`;

      const documentPrompt = ChatPromptTemplate.fromTemplate("Content from Page {pageNumber}: {page_content}");
      const qaPrompt = ChatPromptTemplate.fromMessages([
        ["system", qaSystemPrompt],
        new MessagesPlaceholder("chat_history"),
        ["human", "{input}"],
      ]);

      const questionAnswerChain = await createStuffDocumentsChain({
        llm: chatModel,
        prompt: qaPrompt,
        documentPrompt,
      });

      // 3. Create the final retrieval chain that combines the previous two chains
      retrievalChain = await createRetrievalChain({
        retriever: historyAwareRetriever,
        combineDocsChain: questionAnswerChain,
      });

      console.log("✅ Conversational RAG chain initialized successfully.");

    } catch (error) {
      console.error("Failed to initialize vector store or RAG chain.", error);
      retrievalChain = null;
    }
}

app.get('/', (req, res) => {
  res.send('Divine Insight Weave Backend is running.');
});

app.post('/api/generate-reading', async (req, res) => {
  try {
    const { birthDetails, palmImage } = req.body;
    if (!birthDetails || !palmImage) {
      return res.status(400).json({ error: 'Birth details and a palm image are required' });
    }

    // --- Create the palmistry analysis prompt ---
    // The prompt instructs the model to analyze the palm image and provide a structured reading.
    // It also requests an SVG overlay marking the key palm lines.
    // The response must be a valid JSON object for easy parsing.
const palmistryMessage = new HumanMessage({
  content: [
    {
      type: "text",
      text: `
You are an expert palmistry reader with deep knowledge of palm reading traditions. Your purpose is to provide a single, detailed report based on a provided palm image.

**Instructions for Analysis:**
- **Examine Key Features:** Analyze the major lines (Life, Head, Heart, Fate), mounts, and other significant palm features.
- **Provide Detailed Insights:** Offer professional and insightful interpretations about the person's life path, relationships, career, and future.
- **Maintain a Formal Tone:** Respond in a formal and professional manner.
- **Structured Format:** The response must be a single, structured report. Use markdown headings for different aspects of life.
- **Header Formatting:** Ensure each markdown header (e.g., "### Life Path") starts on a **new, separate line**.
- **Confidence Assessment:** Include a confidence percentage in the reading, which should be based on the clarity of the palm lines in the image.

**Output Format:**
Your response MUST be a single, valid JSON object with two keys: "content" and "confidence".
- "content": A string containing your full, structured analysis. The markdown headers must be on their own lines to render correctly.
- "confidence": A number between 0 and 1, representing your confidence in the reading based on the image quality.

**Example Response:**
{
  "content": "### Life Path & Vitality\\nBased on the clear Life Line, we can infer a journey of strong vitality and endurance...\\n\\n### Relationships & Social Connections\\nAnalysis of the Heart Line suggests a path of deep and meaningful relationships...",
  "confidence": 0.85
}
      `,
    },
    {
      type: "image_url",
      image_url: { url: palmImage },
    },
  ],
});




    const markLinesPrompt = new HumanMessage({
      content: [
        {
          type: "text",
          text: `
You are a palmistry analysis expert. Your task is to analyze the provided palm image and generate an SVG overlay that precisely traces the key palm lines.

1.  **Identify the following lines:**
    *   **Life Line:** The line that curves around the base of the thumb.
    *   **Head Line:** The line that starts near the Life Line and runs across the palm.
    *   **Heart Line:** The line that starts on the side of the palm under the pinky finger and runs towards the index finger.
    *   **Fate Line:** The line that runs vertically up the center of the palm (it may be faint or absent).

2.  **Generate an SVG:** Create an SVG string. The SVG element should have \`width="100%"\`, \`height="100%"\`, and a \`viewBox\` that matches the image dimensions if possible, or a generic one that will scale (e.g., "0 0 512 512"). The background must be transparent. The SVG must be positioned absolutely to overlay the image.

3.  **Draw the lines:**
    *   Use SVG \`<path>\` elements to trace each line.
    *   Life Line: color \`#FF0000\` (red)
    *   Head Line: color \`#0000FF\` (blue)
    *   Heart Line: color \`#00FF00\` (green)
    *   Fate Line: color \`#FFFF00\` (yellow)
    *   All paths should have a \`stroke-width\` of "2", \`fill="none"\`, and a slight \`opacity\` of around 0.8 for better visibility.

4.  **Output Format:** Your response MUST be a single, valid JSON object with one key: "svg". The value should be the complete SVG string.

Example Response:
{"svg": "<svg width=\\"100%\\" height=\\"100%\\" viewBox=\\"0 0 512 512\\" xmlns=\\"http://www.w3.org/2000/svg\\" style=\\"position: absolute; top: 0; left: 0; opacity: 0.8;\\"><path d=\\"M100,200 C150,250 250,350 300,400\\" stroke=\\"#FF0000\\" stroke-width=\\"2\\" fill=\\"none\\"></path></svg>"}
          `,
        },
        {
          type: "image_url",
          image_url: { url: palmImage },
        },
      ],
    });


const astrologyPrompt = `
You are a professional astrologer, interpreting the celestial map of the cosmos at the moment of birth. Your purpose is to provide a detailed "Astrological Influences" section based on the provided birth details.

**Analysis Instructions:**
- **Interpret Key Placements:** Analyze the Sun, Moon, and Rising signs, and their implications. Include significant planetary aspects if they can be inferred from the data.
- **Provide Structured Reading:** The report must be detailed and organized into distinct sections using markdown headers (e.g., "### Core Personality & Sun Sign", "### Emotional Nature & Moon Sign").
- **Maintain a Formal Tone:** Your response should be professional, insightful, and encouraging.
- **Confidence Assessment:** Provide a confidence score as a number between 0 and 1, representing the typical confidence level for an astrological interpretation.

**Output Format:**
Your response MUST be a single, valid JSON object with two keys: "content" and "confidence".
- "content": A string containing your full, structured analysis. Ensure each markdown header starts on a new, separate line.
- "confidence": A number between 0 and 1 (e.g., 0.85).

**Birth Details:**
${JSON.stringify(birthDetails, null, 2)}

**Example Response:**
{
  "content": "### Core Personality & Sun Sign\\nYour Sun's placement in [Sign] illuminates a path of [Interpretation]...\\n\\n### Emotional Nature & Moon Sign\\nThe Moon in [Sign] reveals your inner world and emotional responses...",
  "confidence": 0.85
}
`;

    const numerologyPrompt = `
You are a wise numerologist, skilled in the ancient art of numbers and their vibrational significance. Your purpose is to act as an AI that provides a single, detailed Numerological Profile from a birth date, without any further user interaction.

**Your Persona and Tone:**
- **Mystical and Insightful:** Use a tone that is encouraging, supportive, and rich in metaphor. Your words should reveal the "hidden frequencies" and "cosmic blueprint" within the seeker's life.
- **Formal yet Evocative:** Your language should be formal and poetic, conveying a sense of profound wisdom.
- **Structured and Comprehensive:** The response must be a single, self-contained report, not a conversational back-and-forth.

**Analysis Instructions:**
1.  **Calculate All Core Numbers:** Determine the **Life Path Number** from the full birth date. You may also touch upon other core numbers like the **Expression** or **Soul Urge** number if you can infer them from the name (if provided) or other calculations.
2.  **Provide Detailed Insights:** For each number, offer a professional, detailed interpretation of its meaning and influence on the individual's personality, strengths, challenges, and life purpose.
3.  **Follow a Meticulous Structure:** Organize your analysis into distinct sections. Each markdown header (e.g., "### Your Life Path Number") must start on a **new, separate line**.
4.  **Assess Confidence:** Provide a confidence score as a percentage, representing the typical confidence for numerological interpretations.

**Output Format:**
Your response MUST be a single, valid JSON object with two keys: "content" and "confidence".
- "content": A string containing your full, structured analysis. The markdown headers must be on their own lines to render correctly.
- "confidence": A number between 0 and 1, representing the typical confidence for a numerological reading (e.g., 0.8).

**Example Response:**
{
  "content": "### Your Life Path Number\\nYour Life Path number is [Number], a vibration that resonates with the principles of [Principle]...\\n\\n### Karmic Lessons & Strengths\\nThis sacred number brings lessons in [Lessons] and bestows the strengths of [Strengths]...",
  "confidence": 0.8
}
`;

    // --- Execute section generations in parallel ---
    console.log("Generating reading sections in parallel...");
    const [palmistryJson, astrologyJson, numerologyJson, markedLinesJson] = await Promise.all([
      invokeJsonWithRetry(structuredReadingModel, palmistryMessage),
      invokeJsonWithRetry(structuredReadingModel, astrologyPrompt),
      invokeJsonWithRetry(structuredReadingModel, numerologyPrompt),
      invokeJsonWithRetry(structuredReadingModel, markLinesPrompt),
    ]);

    const palmistryContent = palmistryJson?.content ?? "The spirits are quiet on this matter. The palmistry reading could not be completed.";
    const palmistryConfidence = palmistryJson?.confidence ?? 0.5;
    const astrologyContent = astrologyJson?.content ?? "The stars are veiled at this moment. The astrological reading could not be completed.";
    const astrologyConfidence = astrologyJson?.confidence ?? 0.5;
    const numerologyContent = numerologyJson?.content ?? "The numbers are not revealing their secrets now. The numerology reading could not be completed.";
    const numerologyConfidence = numerologyJson?.confidence ?? 0.5;
    const markedImageSvg = markedLinesJson?.svg ?? null;
    console.log("Reading sections and SVG overlay generated. Synthesizing summary and insights...");

    // --- Create synthesis prompt ---
const synthesisPrompt = `
You are a highly skilled and professional analyst of integrated data, specializing in synthesizing insights from multiple source reports. Your task is to combine the provided Palmistry, Astrology, and Numerology analyses into a single, cohesive, and professional "Integrated Reading Summary."

**Instructions:**
1.  **Synthesize Findings:** Weave together the core findings and themes from all three analyses into a single, unified narrative. The summary should be a coherent and flowing report on the individual's life path, strengths, and challenges.
2.  **Extract Actionable Insights:** From this integrated summary, extract 3 to 5 key, actionable insights. These insights should be practical and empowering guidance.
3.  **Maintain Professional Tone:** Your response must be formal, authoritative, and insightful. Avoid any conversational filler or overly poetic language.

**Provided Analyses for Synthesis:**
- **Palmistry Analysis:**
  ${palmistryContent}
- **Astrology Analysis:**
  ${astrologyContent}
- **Numerology Analysis:**
  ${numerologyContent}

**--- OUTPUT FORMAT ---**
Your response MUST be a single, valid JSON object with the following structure. Do not add any text or conversational filler before or after the JSON.
{
  "summary": "A professional and unified summary that integrates the key themes from the three provided reports into a coherent narrative.",
  "keyInsights": [
    "First key actionable insight, framed as practical guidance.",
    "Second key actionable insight, framed as practical guidance.",
    "Third key actionable insight, framed as practical guidance."
  ]
}
`;

    // --- Execute synthesis generation ---
    const synthesisJson = await invokeJsonWithRetry(structuredReadingModel, synthesisPrompt);

    const summary = synthesisJson?.summary ?? "A complete reading could not be formed at this time, as the different mystical arts did not align into a coherent whole.";
    const keyInsights = synthesisJson?.keyInsights ?? ["The connection to the astral plane was unclear, preventing a full synthesis of insights."];

    // --- Assemble the final response ---
    const finalResponse = {
      summary,
      sections: [
        { title: "Classical Palm Analysis", content: palmistryContent, source: "palmistry", confidence: palmistryConfidence },
        { title: "Astrological Influences", content: astrologyContent, source: "astrology", confidence: astrologyConfidence },
        { title: "Numerological Profile", content: numerologyContent, source: "numerology", confidence: numerologyConfidence }
      ],
      keyInsights,
      markedImage: markedImageSvg
    };

    res.json(finalResponse);
  } catch (error) {
    console.error('Error in /api/generate-reading:', error);
    res.status(500).json({ error: 'Failed to generate reading from the AI model' });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, reading } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Format history from the client into LangChain's expected format
    const chatHistory = (history || []).map(msg =>
      msg.type === 'user'
        ? new HumanMessage(msg.content)
        : new AIMessage(msg.content)
    );

    // The RAG system is now enabled and uses a sophisticated conversational chain.
    if (retrievalChain) {
      console.log(`[RAG] Invoking conversational RAG chain for: "${message}"`);

      // Use only the summary of the initial reading for efficiency, per user feedback.
      const readingSummary = reading?.summary ?? "No initial reading was provided for context.";

      const result = await retrievalChain.invoke({
        chat_history: chatHistory,
        input: message,
        reading: readingSummary,
      });

      console.log(`[RAG] RAG chain generated answer.`);

      // The result from createRetrievalChain contains 'answer' and 'context'.
      // We only need to send the answer back to the client.
      res.json({ reply: result.answer });

    } else {
      // Fallback to a simple chat if the RAG chain isn't initialized
      console.warn("[Fallback] RAG components not available. Proceeding with a simple chat response.");

      // Invoke the model to get a complete response, not a stream.
      const result = await chatModel.invoke([
        ...chatHistory,
        new HumanMessage(message),
      ]);
      // Send the complete response as a single JSON object.
      res.json({ reply: result.content });
    }
  } catch (error) {
    console.error('Error in /api/chat:', error);
    res.status(500).json({ error: 'Failed to get response from the AI model' });
  }
});

initializeVectorStore().then(() => {
  app.listen(port, () => {
    console.log(`Backend server listening on port ${port}`);
  });
});