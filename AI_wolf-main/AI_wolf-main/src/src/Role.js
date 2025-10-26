import { ChatPromptTemplate } from "@langchain/core/prompts";
import { Runnable } from "@langchain/core/runnables";
import { RunnableSequence } from "@langchain/core/runnables";
import { speak_prompt, vote_prompt, lastWord_prompt, think_prompt, decision_prompt, decision_wolf_prompt, observe_prompt, observe_wolf_prompt} from "./constant/role_constant.js";
import { villager_illustrate, wolf_illustrate, seer_illustrate, witch_illustrate, } from "./constant/career_constant.js";
import { system_prompt } from "./constant/system_constant.js";

const career_illustrates = {
    wolf: wolf_illustrate,
    seer: seer_illustrate,
    witch: witch_illustrate,
    villager: villager_illustrate,
  };
  
export class Role{
    constructor(name,llm){
        this.name=name
        this.llm=llm

        //放其他人的發言和自己的發言
        this.history1=[]
        
        //技能使用紀錄
        this.history2=[]

        //旁白
        this.history3=[]

        //最新回合的所有對話
        this.history4=[]

        //前幾回合的對話總結
        this.history5=[]

        //還活著的人
        this.alives=[]

        //如果是狼，可以知道其他狼同伴的身分
        this.wolf=[]

        this.number=0
        this.alive=true
        this.personality=""
        this.personality2=""
        this.career=""
    }

    //添加記憶
    add_memory(text,round,name) {
        this.history1.push({
            回合:round,
            名字:name,
            說的話:text
        });
    }
    add_memory2(text,round,name) {
        this.history2.push({
            回合:round,
            名字:name,
            使用的職業能力:text
        });
    }
    add_memory3(text,round,name) {
        this.history3.push({
            回合:round,
            發生的事:text
        });
    }
    add_memory4(text,round,name) {
        this.history4.push({
            回合:round,
            名字:name,
            說的話:text
        });
    }
    add_memory5(text,round) {
        this.history5.push({
            回合:round,
            這回合的對話總結:text
        });
    }

    //清除記憶
    clear_memory4(){
        this.history4=[]
    }

    //發言3階段 觀察、決策、發言
    //觀察 好人
    async observe(textNow, alives_other){
        const output=[]
        output.push(this.history5, textNow)

        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: observe_prompt },
        ])
        const chain = prompt.pipe(this.llm)
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            output: output,
            history2: this.history2,
            history3: this.history3,
            alives: alives_other
        }
        const response = await chain.invoke(inputs)

        return response.content
    }
    //觀察 狼人
    async observe_wolf(textNow, alives_other){
        const output=[]
        output.push(this.history5, textNow)

        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: observe_wolf_prompt },
        ])
        const chain = prompt.pipe(this.llm)
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            wolf: this.wolf,
            output: output,
            history2: this.history2,
            history3: this.history3,
            alives: alives_other
        }
        const response = await chain.invoke(inputs)
        return response.content
    }
    //決策
    async decision(output, alives_other){
        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: decision_prompt },
        ])
        const chain = prompt.pipe(this.llm)
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            output: output,
            alives: alives_other
        };
        const response = await chain.invoke(inputs);
        return response.content
    }
    async decision_wolf(output, alives_other){
        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: decision_wolf_prompt },
        ])
        const chain = prompt.pipe(this.llm)
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            wolf: this.wolf,
            output: output,
            alives: alives_other
        };
        const response = await chain.invoke(inputs);
        return response.content
    }
    //發言
    async speak(output2, alives_other){
        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: speak_prompt },
        ])
        const chain = prompt.pipe(this.llm)
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            output: output2,
            alives: alives_other
        }
        
        /*
        const preview = await prompt.format(inputs);
        console.log(preview);
        */

        const response = await chain.invoke(inputs);
        return response.content
    }

    //遺言
    async lastWords(alives_other){
        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: lastWord_prompt },
        ])
        const chain = RunnableSequence.from([
            prompt, 
            this.llm, 
        ]);
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            history5: this.history5,
            history2: this.history2,
            history3: this.history3,
        };
        const response = await chain.invoke(inputs);
        return response.content;
    }

    //投票
    async vote(alives_other){
        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: vote_prompt },
        ])
        const chain = RunnableSequence.from([
            prompt, 
            this.llm, 
        ]);
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            history5: this.history5,
            history2: this.history2,
            history3: this.history3,
            alives: alives_other.map(p => ({
                number: p.number,
                name: p.name,
            }))
        };
        const response = await chain.invoke(inputs);
        return response.content;
    }

    //一輪發言結束後，對這輪進行總結
    async think(){
        const prompt = ChatPromptTemplate.fromMessages([
            { role: "system", content: system_prompt },
            { role: "user", content: think_prompt },
        ])
        const chain = RunnableSequence.from([
            prompt, 
            this.llm, 
        ]);
        const inputs = {
            name: this.name,
            number: this.number,
            personality: this.personality,
            career: this.career,
            career_illustrate: career_illustrates[this.career],
            history4: this.history4,
        };
        const response = await chain.invoke(inputs);
        return response.content;
    }
}