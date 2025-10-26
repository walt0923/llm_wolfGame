
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { llm_promt } from "../constant/llm_constant.js";

//讀取環境
import * as dotenv from "dotenv";
dotenv.config()

//Gemeni模型
export const model = new ChatGoogleGenerativeAI({
    model: "gemini-1.5-flash",
    temperature:0.7,
    maxOutputTokens:100,
    //verbose:true,
    apiKey:process.env.GOOGLE_API_KEY,
    systemMessage:llm_promt,
});

/*
import { ChatOpenAI } from "@langchain/openai";
import { llm_promt } from "../constant/llm_constant.js";

//讀取環境
import * as dotenv from "dotenv";
dotenv.config()

//Gemeni模型
export const model = new ChatOpenAI({
    model: "gpt-4o-mini",
    temperature:0.5,
    maxOutputTokens:100,
    //verbose:true,
    apiKey:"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",
    systemMessage:llm_promt,
});
*/
