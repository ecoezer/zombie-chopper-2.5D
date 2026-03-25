class WorldMap {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.gridSize = 100;
        
        
        // Environment details
        this.bushes = [];
        this.bloodStains = [];
        this.rocks = [];
        
        // Generate pre-rendered ground texture (noise)
        this.offCanvas = document.createElement('canvas');
        this.offCanvas.width = 512;
        this.offCanvas.height = 512;
        const offCtx = this.offCanvas.getContext('2d');
        
        // Base dirt/asphalt
        offCtx.fillStyle = '#292b25';
        offCtx.fillRect(0, 0, 512, 512);
        
        // Draw static noise for realistic texture
        for(let i=0; i<8000; i++) {
            const val = Math.random() > 0.5 ? 255 : 0;
            const alpha = Math.random() * 0.04 + 0.01;
            offCtx.fillStyle = `rgba(${val}, ${val}, ${val}, ${alpha})`;
            const size = Math.random() * 3 + 1;
            offCtx.fillRect(Math.random() * 512, Math.random() * 512, size, size);
        }
        
        // Add some random darker dirt spots
        for(let i=0; i<200; i++) {
            offCtx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            offCtx.beginPath();
            offCtx.arc(Math.random()*512, Math.random()*512, 3 + Math.random()*20, 0, Math.PI*2);
            offCtx.fill();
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
        ctx.translate(-camera.x % 512, -camera.y % 512);
        ctx.fillStyle = this.groundPattern;
        // Fill a much larger area to cover screen safely
        ctx.fillRect(-512, -512, camera.canvas.width + 1024, camera.canvas.height + 1024);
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
