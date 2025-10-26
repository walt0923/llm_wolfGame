import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { wolf_illustrate, seer_illustrate, witch_illustrate,wolf_career_illustrate, seer_career_illustrate, witch_career_illustrate, } from "./constant/career_constant.js";
import { wolf_prompt, seer_prompt, witchAntidote_prompt, witchPoison_prompt } from "./constant/career_constant.js";
import { system_prompt } from "./constant/system_constant.js";

const career_illustrates = {
    wolf: [wolf_illustrate, wolf_career_illustrate],
    seer: [seer_illustrate, seer_career_illustrate],
    witch: [witch_illustrate, witch_career_illustrate],
};
  
export async function wolf_action(wolves, alives_other){
    const chooseWolve = Math.floor(Math.random() * wolves.length);
    const wolve = wolves[chooseWolve];
    const alives_others = alives_other.filter((player) => player.name != wolve.name);

    const prompt = ChatPromptTemplate.fromMessages([
        { role: "system", content: system_prompt },
        { role: "user", content: wolf_prompt },
    ])
    const chain = RunnableSequence.from([
        prompt, 
        wolve.llm, 
    ]);
    const inputs = {
        name: wolve.name,
        number: wolve.number,
        personality: wolve.personality,
        career: wolve.career,
        career_illustrate: career_illustrates[wolve.career],
        history5: wolve.history5,
        history2: wolve.history2,
        history3: wolve.history3,
        alives_list: alives_others,
        wolves: wolves.map(w => ({
            number: w.number,
            name: w.name,
        }))
    };
    
    const response = await chain.invoke(inputs);
    return response.content;
}

export async function witch_action_antidote(witch, wolfTarget, alives_other){
    const alives_list2 = alives_other.filter((player) => player.name == wolfTarget[0].name);

    const prompt1 = ChatPromptTemplate.fromMessages([
        { role: "system", content: system_prompt },
        { role: "user", content: witchAntidote_prompt },
    ])
    const chain1 = RunnableSequence.from([
        prompt1, 
        witch[0].llm, 
    ]);
    const inputs1 = {
        name: witch[0].name,
        number: witch[0].number,
        personality: witch[0].personality,
        career: witch[0].career,
        career_illustrate: career_illustrates[witch[0].career],
        history5: witch[0].history5,
        history2: witch[0].history2,
        history3: witch[0].history3,
        wolfTarget: wolfTarget[0].name
    };
    const response1 = await chain1.invoke(inputs1);
    return response1.content;
}
export async function witch_action_poison(witch, alives_other){
    const alives_others = alives_other.filter((player) => player.name != witch[0].name);

    const prompt2 = ChatPromptTemplate.fromMessages([
        { role: "system", content: system_prompt },
        { role: "user", content: witchPoison_prompt },
    ])
    const chain2 = RunnableSequence.from([
        prompt2, 
        witch[0].llm, 
    ]);
    const inputs2 = {
        name: witch[0].name,
        number: witch[0].number,
        personality: witch[0].personality,
        career: witch[0].career,
        career_illustrate: career_illustrates[witch[0].career],
        history5: witch[0].history5,
        history2: witch[0].history2,
        history3: witch[0].history3,
        alives_list: alives_others,
    };
    const response2 = await chain2.invoke(inputs2);
    return response2.content;
}

export async function seer_action(seer, alives_other){
    const alives_others = alives_other.filter((player) => player.name != seer[0].name);

    const prompt = ChatPromptTemplate.fromMessages([
        { role: "system", content: system_prompt },
        { role: "user", content: seer_prompt },
    ])
    const chain = RunnableSequence.from([
        prompt, 
        seer[0].llm, 
    ]);
    const inputs = {
        name: seer[0].name,
        number: seer[0].number,
        personality: seer[0].personality,
        career: seer[0].career,
        career_illustrate: career_illustrates[seer[0].career],
        history5: seer[0].history5,
        history2: seer[0].history2,
        history3: seer[0].history3,
        alives_list: alives_others,
    };
    const response = await chain.invoke(inputs);
    return response.content;
}