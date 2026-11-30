// gameover screen

class Gameover {

    constructor(success, secretText){
        if (success) {
            this.message = "You Win!";
        } else {
            this.message = "You Lose! Try again!";
        }
        this.secretText = secretText;

        // some logging for debugging
        console.log(`[Gameover] the real secret was: ${secretText}`);
        this.menu_button = new Button("Back to Menu", width/2, height - 80, 150, 50);
    }

    render() {
        background("#000000");

        // show gameover text
        rectMode(CENTER);
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(24);
        text("Game Over: " + this.message, width/2, height/3);

        // show result
        textSize(16);
        text("It actually wanted: " + this.secretText, width/2, height/3 + 50, width - 80, 100);

        // render back to menu button
        this.menu_button.render();
    }

    // check if clicked button to return to menu page
    menu() {
        if (this.menu_button.contains(mouseX, mouseY)) {
            return true;
        }
        return false;
    }

}