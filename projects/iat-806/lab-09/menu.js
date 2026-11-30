// menu screen/page

class Menu {

    constructor(){
        this.start_button = new Button("Start", width/2, height/2, 100, 50);
    }

    render() {
        background("#000000");

        // render title
        rectMode(CENTER);
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(32);
        text("Knock Twice", width/2, height/3);

        // render button
        this.start_button.render();
    }

    // check if start button is clicked
    start() {
        if (this.start_button.contains(mouseX, mouseY)) {
            return true;
        }
        return false;
    }

}