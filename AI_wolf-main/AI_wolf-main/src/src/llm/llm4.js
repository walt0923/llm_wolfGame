import { ChatOpenAI } from "@langchain/openai";
import { llm_promt } from "./llm_constant.js";

//讀取環境
import * as dotenv from "dotenv";
dotenv.config()

//Gemeni模型
export const model = new ChatOpenAI({
    model: "gpt-4.1",
    temperature:0.5,
    maxOutputTokens:100,
    //verbose:true,
    apiKey:process.env.OPENAI_API_KEY,
    systemMessage:llm_promt,
});

