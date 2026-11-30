// The monster behind the door

class Monster {

    // initialze with the monster's secret
    constructor(secret) {
        this.secret = secret;
    }

    async ask(question, model) {
        // the prompt for the llm 
        const prompt = `You are a thing that can only answer by knocking, through a door.
This is secretly true about you: "${this.secret.text}"
Someone just asked: "${question}"

If this is a proper yes/no question, answer honestly based on the truth
above: say yes if the truth confirms it, and say no if the truth
contradicts it OR simply doesn't involve it at all (a truth about hunger
means "is it cold?" is answered no, not "can't say" - the truth not
mentioning something is itself a no).
Only refuse to answer if the question itself isn't a yes/no question at
all (it's open-ended, asks you to do something, or is nonsense).

Reply with exactly one word: TWO (yes), ONE (no), or NONE (can't be
answered yes/no). Nothing else.`;

        let response = await model.chat(prompt);
        // logging for debuggin
        console.log(`[Monster] asked "${question}" -> raw response: ${JSON.stringify(response)}`);
        response = response.trim().toUpperCase();

        // we check the response, with NONE default
        if (response.includes("NONE")) return 0;
        if (response.includes("TWO")) return 2;
        if (response.includes("ONE")) return 1;
        return 0;
    }

}