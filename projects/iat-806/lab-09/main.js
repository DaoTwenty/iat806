
// list of secrets to guess
const SECRETS = [
  { id: "lamp",      text: "It wants the lamp on the shelf turned off." },
  { id: "forgive",   text: "It wants to be forgiven for something." },
  { id: "leave",     text: "It wants you to leave the house." },
  { id: "notalone",  text: "It is not alone." },
  { id: "open",      text: "It wants you to open the door." },
  { id: "name",      text: "It wants you to say its name out loud." },
  { id: "cold",      text: "It is cold and wants a blanket passed under the door." },
  { id: "remembers", text: "It remembers who used to live in this house." },
  { id: "hungry",    text: "It is hungry." },
  { id: "trapped",   text: "It is trapped and wants help getting out." },
  { id: "warning",   text: "It is trying to warn you about something else in the house." },
  { id: "mistake",   text: "It thinks you are someone else." },
  { id: "music",     text: "It wants you to keep playing the music." },
  { id: "silence",   text: "It wants complete silence." },
];
let bg;
let secret;
let model = new ModelAPI();
let game = null;

// game sttatus
const STATUS = {
    menu: "Menu",
    game: "Game",
    over: "GameOver"
}

let game_status = STATUS.menu

// menu and gameover pages
let menu; 
let gameover;

let assets;

async function setup() {

    // load all async assets
    const [
        background,
        doorIdle, doorJitterA, doorJitterB, doorBurst1, doorBurst2, doorBurst3,
        knockTwo, knockOne,
        candle,
        flameFlicker1, flameFlicker2, flameFlicker3, flameFlicker4,
        flameLow1, flameLow2, flameOut,
        static1, static2, static3,
    ] = await Promise.all([
        loadImage('assets/01_background.png'),
        loadImage('assets/02_door_idle.png'),
        loadImage('assets/03_door_jitter_a.png'),
        loadImage('assets/04_door_jitter_b.png'),
        loadImage('assets/05_door_burst_1_cracked.png'),
        loadImage('assets/06_door_burst_2_breaking.png'),
        loadImage('assets/07_door_burst_3_burst.png'),
        loadImage('assets/08_knock_two.png'),
        loadImage('assets/09_knock_one.png'),
        loadImage('assets/10_candle_body.png'),
        loadImage('assets/11_flame_flicker_1.png'),
        loadImage('assets/12_flame_flicker_2.png'),
        loadImage('assets/13_flame_flicker_3.png'),
        loadImage('assets/14_flame_flicker_4.png'),
        loadImage('assets/15_flame_low_1.png'),
        loadImage('assets/16_flame_low_2.png'),
        loadImage('assets/17_flame_out_smoke.png'),
        loadImage('assets/18_static_1.png'),
        loadImage('assets/19_static_2.png'),
        loadImage('assets/20_static_3.png'),
    ]);

    // organize the assets
    assets = {
        background,
        door: { idle: doorIdle, jitterA: doorJitterA, jitterB: doorJitterB, burst1: doorBurst1, burst2: doorBurst2, burst3: doorBurst3 },
        knock: { two: knockTwo, one: knockOne },
        candle,
        flame: {
            flicker: [flameFlicker1, flameFlicker2, flameFlicker3, flameFlicker4],
            low: [flameLow1, flameLow2],
            out: flameOut,
        },
        static: [static1, static2, static3],
    };

    createCanvas(480, 600).parent('sketch'); 
    // for the pixel art
    noSmooth(); 
    // create model with the default provider
    model.setup(model.provider); 
    menu = new Menu();
}

function draw() {

    // render depending on game status
    if (game_status == STATUS.menu) {
        menu.render();
    } else if (game_status == STATUS.game) {
        if (game == null) {
            // create game with random secret
            game = new Game(SECRETS[Math.floor(Math.random() * SECRETS.length)], model, assets)
        }
        game.render();
        if (game.done()) {
            // move to gameover if game is over
            gameover = new Gameover(game.status(), game.secret.text);
            game_status = STATUS.over;
        }
    } else {
        gameover.render();
    }

    // look for any provider changes via dropdown
    let selected_model = model.provider_select.value;
    if (selected_model != model.provider) {
        model.setup(selected_model);
    }
}

// handle mouse clicks
function mouseClicked(event) {

    if (game_status == STATUS.menu) {
        // if start button is clicked
        if (menu.start()) {
            game_status = STATUS.game;
        }
    } else if (game_status == STATUS.game) {
        // game clicking logic
        game.mouseClicked();
    } else if (game_status == STATUS.over) {
        if (gameover.menu()) {
            // if back to menu buon is clicked
            // also reset game to null
            game_status = STATUS.menu;
            game = null; 
        }
    }

}