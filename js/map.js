class WorldMap {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.gridSize = 100;
        
        
        // Environment details
        this.bushes = [];
        this.bloodStains = [];
        this.rocks = [];
        
        // Generate High-Fidelity Procedural Ground Texture
        this.offCanvas = document.createElement('canvas');
        const res = 1024; // High resolution 
        this.offCanvas.width = res;
        this.offCanvas.height = res;
        const offCtx = this.offCanvas.getContext('2d');
        
        // 1. BASE: Cracked Asphalt
        offCtx.fillStyle = '#2c2e30'; // Dark asphalt base
        offCtx.fillRect(0, 0, res, res);
        
        // Photorealistic noise/grain
        for(let i=0; i<30000; i++) {
            const val = Math.random() > 0.5 ? 255 : 0;
            const alpha = Math.random() * 0.03 + 0.01;
            offCtx.fillStyle = `rgba(${val}, ${val}, ${val}, ${alpha})`;
            const size = Math.random() * 2 + 1;
            offCtx.fillRect(Math.random() * res, Math.random() * res, size, size);
        }

        // 2. CRACKS: Random jagged lines across the tile
        offCtx.strokeStyle = '#111';
        offCtx.lineJoin = 'round';
        offCtx.lineCap = 'round';
        for (let i = 0; i < 40; i++) {
            offCtx.beginPath();
            let cx = Math.random() * res;
            let cy = Math.random() * res;
            offCtx.moveTo(cx, cy);
            offCtx.lineWidth = Math.random() * 3 + 1;
            const segments = 10 + Math.random() * 20;
            
            for(let j = 0; j < segments; j++) {
                cx += (Math.random() - 0.5) * 40;
                cy += (Math.random() - 0.5) * 40;
                offCtx.lineTo(cx, cy);
                
                // 3. OVERGROWN WEEDS COMING THROUGH CRACKS
                if (Math.random() < 0.3) {
                    offCtx.save();
                    offCtx.fillStyle = `rgb(${20+Math.random()*20}, ${60+Math.random()*40}, ${20+Math.random()*20})`;
                    offCtx.beginPath();
                    offCtx.arc(cx, cy, 2 + Math.random()*4, 0, Math.PI*2);
                    offCtx.fill();
                    // Sharp weed leaves
                    for (let w = 0; w < 3; w++) {
                        offCtx.fillRect(cx + (Math.random()-0.5)*10, cy + (Math.random()-0.5)*10, 2, 6);
                    }
                    offCtx.restore();
                }
            }
            offCtx.stroke();
        }

        // 4. DRIED BLOOD STAINS
        for (let i = 0; i < 60; i++) {
            offCtx.fillStyle = `rgba(${50 + Math.random()*40}, 5, 5, ${0.4 + Math.random()*0.4})`;
            let bx = Math.random() * res;
            let by = Math.random() * res;
            offCtx.beginPath();
            offCtx.ellipse(bx, by, 10 + Math.random()*30, 5 + Math.random()*15, Math.random()*Math.PI, 0, Math.PI*2);
            offCtx.fill();
            // Splatters around stain
            for(let s = 0; s < 5; s++) {
                offCtx.beginPath();
                offCtx.arc(bx + (Math.random()-0.5)*40, by + (Math.random()-0.5)*40, Math.random()*4, 0, Math.PI*2);
                offCtx.fill();
            }
        }

        // 5. SCATTERED DEBRIS
        for (let i = 0; i < 500; i++) {
            offCtx.fillStyle = (Math.random() > 0.5) ? '#444' : '#665f4f'; // concrete or dirt
            offCtx.fillRect(Math.random() * res, Math.random() * res, 2 + Math.random()*4, 2 + Math.random()*6);
        }

        // Try to load external ground image (users can drop ground.jpg in assets)
        this.groundImage = new Image();
        this.groundImage.src = 'assets/ground.jpg';
        this.groundImage.onload = () => {
            this.groundPattern = null; // force pattern recreation when loaded
        };

        this.groundPattern = null;

        // Create random bushes
        for(let i=0; i<400; i++) {
            this.bushes.push({
                x: Math.random() * width,
                y: Math.random() * height,
                r: 15 + Math.random() * 25,
                color: `hsl(${90 + Math.random()*30}, ${40 + Math.random()*20}%, ${15 + Math.random()*15}%)`,
                rotation: Math.random() * Math.PI * 2
            });
        }
        
        // Create random tiny rocks/debris
        for(let i=0; i<1500; i++) {
            this.rocks.push({
                x: Math.random() * width,
                y: Math.random() * height,
                r: 2 + Math.random() * 5,
                color: `hsl(0, 0%, ${15 + Math.random()*25}%)`
            });
        }
    }
    
    addBlood(x, y) {
        // Add a cluster of blood stains
        const numStains = 3 + Math.random() * 4;
        for(let i=0; i<numStains; i++) {
            this.bloodStains.push({
                x: x + (Math.random()-0.5)*30,
                y: y + (Math.random()-0.5)*30,
                r: 3 + Math.random()*12,
                a: Math.random() * Math.PI * 2
            });
        }
        
        // Prevent array from growing infinitely
        if(this.bloodStains.length > 2000) {
            this.bloodStains.splice(0, numStains);
        }
    }

    draw(ctx, camera) {
        if (!this.groundPattern) {
            if (this.groundImage.complete && this.groundImage.naturalWidth > 0) {
                this.groundPattern = ctx.createPattern(this.groundImage, 'repeat');
            } else {
                this.groundPattern = ctx.createPattern(this.offCanvas, 'repeat');
            }
        }

        // Apply ground pattern (tiled)
        // We use context translation to make the pattern offset based on camera, so it perfectly sticks to world coords!
        ctx.save();
        ctx.translate(-camera.x % 1024, -camera.y % 1024); // Sync tile size 1024
        ctx.fillStyle = this.groundPattern;
        // Fill a much larger area to cover screen safely
        ctx.fillRect(-1024, -1024, camera.canvas.width + 2048, camera.canvas.height + 2048);
        ctx.restore();

        // Draw boundaries
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
        ctx.lineWidth = 10;
        ctx.strokeRect(-camera.x, -camera.y, this.width, this.height);

        // Draw permanent blood stains seamlessly on the ground
        ctx.fillStyle = 'rgba(120, 0, 0, 0.7)';
        for(let stain of this.bloodStains) {
            // Only draw if visible on camera
            if(stain.x > camera.x - stain.r && stain.x < camera.x + camera.canvas.width + stain.r &&
               stain.y > camera.y - stain.r && stain.y < camera.y + camera.canvas.height + stain.r) {
                ctx.beginPath();
                ctx.ellipse(stain.x - camera.x, stain.y - camera.y, stain.r, stain.r/1.5, stain.a, 0, Math.PI*2);
                ctx.fill();
            }
        }
        
        // Draw 3D Rocks to break up the flat terrain
        for(let rock of this.rocks) {
            if(rock.x > camera.x - rock.r && rock.x < camera.x + camera.canvas.width + rock.r &&
               rock.y > camera.y - rock.r && rock.y < camera.y + camera.canvas.height + rock.r) {
                // Shadow
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.beginPath();
                ctx.arc(rock.x - camera.x + rock.r*0.5, rock.y - camera.y + rock.r*0.5, rock.r, 0, Math.PI*2);
                ctx.fill();
                
                // Stack a couple slices for rock
                for(let i=0; i<3; i++) {
                    ctx.fillStyle = (i===2) ? '#555' : rock.color;
                    ctx.beginPath();
                    ctx.arc(rock.x - camera.x, rock.y - camera.y - i*1.5, rock.r * (1 - i*0.2), 0, Math.PI*2);
                    ctx.fill();
                }
            }
        }

        // Draw bushes (only if visible)
        for(let bush of this.bushes) {
            if(bush.x > camera.x - bush.r - 20 && bush.x < camera.x + camera.canvas.width + bush.r + 20 &&
               bush.y > camera.y - bush.r - 20 && bush.y < camera.y + camera.canvas.height + bush.r + 20) {
                
                const treeHeight = bush.r * 1.5;

                // Ground shadow
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.save();
                ctx.translate(bush.x - camera.x + treeHeight * 0.5, bush.y - camera.y + treeHeight * 0.5);
                ctx.beginPath();
                ctx.ellipse(0, 0, bush.r, bush.r * 0.8, 0, 0, Math.PI*2);
                ctx.fill();
                ctx.restore();

                // Trunk (connecting ground to canopy)
                ctx.fillStyle = '#3e2723';
                const trunkWidth = bush.r * 0.4;
                ctx.fillRect(bush.x - camera.x - trunkWidth/2, bush.y - camera.y - treeHeight, trunkWidth, treeHeight);

                // Canopy / Leaves (elevated by treeHeight)
                ctx.fillStyle = bush.color;
                ctx.beginPath();
                ctx.arc(bush.x - camera.x, bush.y - camera.y - treeHeight, bush.r, 0, Math.PI*2);
                ctx.fill();
                
                // Top detail (elevated further)
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.beginPath();
                ctx.arc(bush.x - camera.x - bush.r*0.2, bush.y - camera.y - treeHeight - bush.r*0.2, bush.r*0.6, 0, Math.PI*2);
                ctx.fill();
            }
        }

        // Draw bounds
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
        ctx.lineWidth = 10;
        ctx.strokeRect(-camera.x, -camera.y, this.width, this.height);
    }
}
