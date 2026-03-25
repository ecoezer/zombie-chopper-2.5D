class Camera {
    constructor(canvas, width, height) {
        this.canvas = canvas;
        this.x = 0;
        this.y = 0;
        this.width = width;
        this.height = height;
        this.scale = 1;
    }

    follow(target, smooth = 0.1) {
        // Target center
        let targetX = target.x - this.canvas.width / 2 / this.scale;
        let targetY = target.y - this.canvas.height / 2 / this.scale;
        
        // Clamp to map bounds
        targetX = Math.max(0, Math.min(targetX, this.width - this.canvas.width / this.scale));
        targetY = Math.max(0, Math.min(targetY, this.height - this.canvas.height / this.scale));

        // Smooth camera movement
        this.x += (targetX - this.x) * smooth;
        this.y += (targetY - this.y) * smooth;
    }
    
    // Convert screen coordinates to world coordinates
    screenToWorld(screenX, screenY) {
        // Reverse tilt factor from main.js (0.75)
        const tilt = 0.75;
        const cy = this.canvas.height / 2;
        let logicalY = cy + (screenY - cy) / tilt;

        return {
            x: screenX / this.scale + this.x,
            y: logicalY / this.scale + this.y
        };
    }
}
