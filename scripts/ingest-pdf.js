import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Since we are in a module, __dirname is not available.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file from the project root
dotenv.config({ path: path.resolve(__dirname, '../.env') });

if (!process.env.GEMINI_API_KEY) {
  console.error("🔴 GEMINI_API_KEY is not set in the .env file. Please make sure it is configured correctly.");
  process.exit(1);
}

// --- Configuration ---
// Place your PDF in a `data` directory inside the `src` folder.
const PDF_PATH = path.resolve(__dirname, "../src/data/the-secret-palm.pdf");
const VECTOR_STORE_PATH = path.resolve(__dirname, "../vector_store");
// --- End Configuration ---

async function run() {
  try {
    console.log(`Loading PDF from: ${PDF_PATH}`);
    const loader = new PDFLoader(PDF_PATH);
    const docs = await loader.load();
    if (docs.length === 0) {
      console.error("No documents were loaded from the PDF. Please check the file path and content.");
      return;
    }
    console.log(`${docs.length} document(s) loaded.`);

    console.log("Splitting text into chunks...");
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1500,
      chunkOverlap: 200,
    });
    const documents = await splitter.splitDocuments(docs);
    console.log(`${documents.length} chunks created.`);

    console.log("Initializing embeddings model...");
    const embeddings = new GoogleGenerativeAIEmbeddings({
      apiKey: process.env.GEMINI_API_KEY,
      modelName: "embedding-001",
    });

    console.log("Creating vector store from documents. This may take a moment...");
    const vectorStore = await MemoryVectorStore.fromDocuments(documents, embeddings);
    console.log("✅ Vector store created successfully.");
    console.log("Vector store successfully created in memory.");

    console.log("Ingestion complete! The vector store is ready.");
  } catch (error) {
    console.error("An error occurred during the ingestion process:", error);
  }
}

run();
