// class for poop

class Poop {

    constructor(x, y, size) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.start = millis();
    }

    // after a certain time, it is gone
    should_dissapear() {
        return millis() - this.start > 1000 * POOP_LIFETIME;
    }

    // draw the poop
    show() {
        push();
        noStroke();
        fill("#433015");
        circle(this.x, this.y, this.size);
        pop();
    }
        
}