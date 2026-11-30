// Class for the game engine

const GAME_STATE = {
    asking: "Asking",
    thinking: "Thinking",
    reacting: "Reacting",
    accusing: "Accusing",
    won: "Won",
    lost: "Lost",
};

// how many questions
// kind of like number of lives before losing
const STARTING_BUDGET = 6;

// number of frames for the knocks
const REACTION_FRAMES = 20; 

// how many accusation options to show
const MIN_CANDIDATES = 5;
const MAX_CANDIDATES = 10;

class Game {

    constructor(secret, model, assets) {
        // initialize with secrets, monsters, and image assets
        this.secret = secret;
        this.model = model;
        this.assets = assets;
        this.monster = new Monster(secret);

        // default internal variables
        this.state = GAME_STATE.asking;
        this.budget = STARTING_BUDGET;
        this.last_result = null;
        this.reaction_until = 0;
        this.lost_at = 0;


        this.question_input = document.querySelector('#question');
        this.ask_button = document.querySelector('#ask');
        this.question_input.style.display = 'block';
        this.ask_button.style.display = 'block';

        // watchers for the text input
        this.question_input.onkeydown = (e) => {
            if (e.key === 'Enter') this.ask_question();
        };
        this.ask_button.onclick = () => this.ask_question();

        // find random secrets to show alongside real secret
        const candidate_count = Math.floor(random(MIN_CANDIDATES, MAX_CANDIDATES + 1));
        const decoys = shuffle(SECRETS.filter((s) => s.id !== secret.id)).slice(0, candidate_count - 1);
        this.candidates = shuffle([secret, ...decoys]);

        // button to view different secrets and pick one
        this.accuse_button = new Button("I know what it wants", width / 2, height - 40, width - 40, 50);

        // render all the buttons for the accusations in a grid
        const pad = 10;
        const top = 20;
        const bottom_margin = 70;
        const bh = (height - top - bottom_margin - pad * (this.candidates.length + 1)) / this.candidates.length;
        const bw = width - 40;

        this.candidate_buttons = this.candidates.map((s, i) => {
            const y = top + pad + i * (bh + pad) + bh / 2;
            return new Button(s.text, width / 2, y, bw, bh);
        });
        this.back_button = new Button("Back", width / 2, height - bottom_margin / 2, bw, 40);
    }

    // render the page
    render() {
        this.update_input_activated();

        if (this.state === GAME_STATE.accusing) {
            this.render_accusations();
            return;
        }

        // render stackable assets
        background(this.assets.background);
        // overlay door
        image(this.door_frame(), 0, 0, width, height);
        image(this.assets.candle, 0, 0, width, height);
        // overlay flickering flame
        image(this.flame_frame(), 0, 0, width, height);

        // render knocking frame
        const overlay = this.overlay_frame();
        if (overlay) {
            image(overlay, 0, 0, width, height);
        }

        if (!this.done()) {
            this.accuse_button.render();
        }

        // reaction for a few frames, then losing if no more questions, or back to asking
        if (this.state === GAME_STATE.reacting && frameCount >= this.reaction_until) {
            if (this.budget <= 0) {
                this.state = GAME_STATE.lost;
                this.lost_at = frameCount;
            } else {
                this.state = GAME_STATE.asking;
            }
        }
    }

    // render the different secrets to choose from
    render_accusations() {
        background(0);
        for (const btn of this.candidate_buttons) {
            btn.render();
        }
        this.back_button.render();
    }

    door_frame() {
        // render door opening after losing
        if (this.state === GAME_STATE.lost) {
            const elapsed = frameCount - this.lost_at;
            if (elapsed < 15) return this.assets.door.burst1;
            if (elapsed < 30) return this.assets.door.burst2;
            return this.assets.door.burst3;
        }
        // when monster reacts, the door jitters
        if (this.state === GAME_STATE.reacting && this.last_result > 0) {
            return Math.floor(frameCount / 3) % 2 === 0 ? this.assets.door.jitterA : this.assets.door.jitterB;
        }
        // else closed door
        return this.assets.door.idle;
    }

    // flickering flame, depending on how many questions are left
    flame_frame() {
        if (this.budget <= 0) return this.assets.flame.out;
        if (this.budget <= 2) {
            const frames = this.assets.flame.low;
            return frames[Math.floor(frameCount / 20) % frames.length];
        }
        const frames = this.assets.flame.flicker;
        return frames[Math.floor(frameCount / 10) % frames.length];
    }

    // overlaying reaction frames, like knocking
    overlay_frame() {
        // nothing if no reaction
        if (this.state !== GAME_STATE.reacting) return null;
        // render knock based on response of last result
        if (this.last_result === 2) return this.assets.knock.two;
        if (this.last_result === 1) return this.assets.knock.one;
        const frames = this.assets.static;
        return frames[Math.floor(frameCount / 4) % frames.length];
    }

    // update whether use can ask question, only valid in asking phase
    update_input_activated() {
        const enabled = this.state === GAME_STATE.asking;
        this.question_input.disabled = !enabled;
        this.ask_button.disabled = !enabled;
        if (this.done()) {
            this.question_input.style.display = 'none';
            this.ask_button.style.display = 'none';
        }
    }

    // ask the question
    async ask_question() {
        if (this.state !== GAME_STATE.asking) return;
        const question = this.question_input.value.trim();
        if (!question) return;

        this.state = GAME_STATE.thinking;
        this.question_input.value = '';

        try {
            this.last_result = await this.monster.ask(question, this.model);
        } catch (err) {
            console.error('chat() failed:', err);
            // when error, we assume model responding with "NONE"
            this.last_result = 0;
        }

        // update remaining questions count
        this.budget--;
        this.state = GAME_STATE.reacting;
        this.reaction_until = frameCount + REACTION_FRAMES;
    }

    // handle the different buttons
    mouseClicked() {
        if (this.state === GAME_STATE.asking) {
            if (this.accuse_button.contains(mouseX, mouseY)) {
                 // show secrets list
                this.state = GAME_STATE.accusing;
            }
            return;
        }

        if (this.state === GAME_STATE.accusing) {
            if (this.back_button.contains(mouseX, mouseY)) {
                // back to main screen
                this.state = GAME_STATE.asking;
                return;
            }
            // pick one of the candidates, only in accusing page
            for (let i = 0; i < this.candidate_buttons.length; i++) {
                if (this.candidate_buttons[i].contains(mouseX, mouseY)) {
                    const guess = this.candidates[i];
                    this.state = GAME_STATE.lost;
                    if (guess.id == this.secret.id) {
                        this.state = GAME_STATE.won;
                    }
                    this.lost_at = frameCount;
                    return;
                }
            }
        }
    }

    // true once the player has won or lost
    done() {
        return this.state === GAME_STATE.won || this.state === GAME_STATE.lost;
    }

    // whether game was won or lost
    status() {
        return this.state === GAME_STATE.won;
    }

}