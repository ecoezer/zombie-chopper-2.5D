class Entity {
    constructor(x, y, radius) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.vx = 0;
        this.vy = 0;
        this.rotation = 0;
        this.markedForDeletion = false;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
    }

    draw(ctx, camera) {
        // Base visualization if needed
    }
}

class Player extends Entity {
    constructor(x, y) {
        super(x, y, 20);
        this.speed = 200;
        this.health = 100;
        this.maxHealth = 100;
        this.lastShot = 0;
        this.fireRate = 0.1;
        this.z = 60; // Altitude
        this.vz = 0;
        this.dead = false;
    }

    update(dt, mapWidth, mapHeight) {
        if (this.dead) {
            this.vz -= 200 * dt; // Gravity when engine fails
            this.z += this.vz * dt;
            
            // Spin out of control
            this.rotation += 3 * dt;
            
            // Slide slightly
            this.x += this.vx * dt * 0.5;
            this.y += this.vy * dt * 0.5;
            
            if (this.z <= 0) {
                this.z = 0;
                this.vz = 0;
                this.vx = 0;
                this.vy = 0;
            }
            return; // No control when dead
        }

        this.vx = 0;
        this.vy = 0;
        
        if (Input.keys.w) this.vy -= this.speed;
        if (Input.keys.s) this.vy += this.speed;
        if (Input.keys.a) this.vx -= this.speed;
        if (Input.keys.d) this.vx += this.speed;

        if (this.vx !== 0 && this.vy !== 0) {
            const length = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
            this.vx = (this.vx / length) * this.speed;
            this.vy = (this.vy / length) * this.speed;
        }

        this.x = Math.max(this.radius, Math.min(this.x + this.vx*dt, mapWidth - this.radius));
        this.y = Math.max(this.radius, Math.min(this.y + this.vy*dt, mapHeight - this.radius));
    }

    draw(ctx, camera) {
        const flyHeight = this.z; // Use dynamic altitude
        
        ctx.save();
        ctx.translate(this.x - camera.x + flyHeight*0.4, this.y - camera.y + flyHeight*0.4);
        ctx.rotate(this.rotation); 
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        // Shadow gets smaller as we go higher, larger as we fall, simple scaling:
        ctx.scale(1 + flyHeight*0.005, 1 + flyHeight*0.005);
        ctx.ellipse(-15, 0, 55, 15, 0, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();

        // If completely crashed on ground, make it look darker/burned
        const isCrashed = this.dead && this.z <= 0;

        for (let i = 0; i < 24; i++) {
            ctx.save();
            ctx.translate(this.x - camera.x, this.y - camera.y - flyHeight - i*2);
            ctx.rotate(this.rotation);
            
            let baseC = 25 + i * 1.5;
            let darkC = 15 + i;
            let hlC = 35 + i * 2;
            
            if (isCrashed) {
                baseC *= 0.3; darkC *= 0.3; hlC *= 0.3; // Very dark burned look
            }

            ctx.lineWidth = 1;
            ctx.strokeStyle = `rgb(${darkC*0.6}, ${darkC*0.6}, ${darkC*0.6})`;

            if (i < 2) {
                // Wheels (Black Hawks have a tailwheel and two front wheels)
                ctx.fillStyle = '#0a0a0a';
                ctx.fillRect(15, -14, 8, 6);   // Front Right
                ctx.fillRect(15, 8, 8, 6);     // Front Left
                ctx.fillRect(-50, -3, 8, 6);   // Tail wheel
            } else if (i < 5) {
                // Wheel struts / underneath belly
                ctx.fillStyle = `rgb(${darkC}, ${darkC}, ${darkC})`;
                ctx.fillRect(18, -8, 2, 6);
                ctx.fillRect(18, 2, 2, 6);
                ctx.fillRect(-48, -1, 4, 3);
                // Lower belly
                ctx.fillRect(-25, -6, 40, 12);
            } else if (i < 14) {
                // Main Fuselage
                ctx.fillStyle = `rgb(${baseC*0.9}, ${baseC}, ${baseC*0.8})`;
                
                // Nose
                ctx.beginPath();
                ctx.ellipse(32, 0, 16, 11, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Mid body
                ctx.fillRect(-40, -12, 70, 24);
                ctx.strokeRect(-40, -12, 70, 24);
                
                // Tail boom (thinner and long)
                ctx.fillRect(-75, -5, 35, 10);
                ctx.strokeRect(-75, -5, 35, 10);

                // ESSS stub wings (External stores support system) for rockets
                if (i > 7 && i < 11) {
                    ctx.fillStyle = '#222';
                    // Pylons sticking out
                    ctx.fillRect(5, -28, 10, 16);
                    ctx.fillRect(5, 12, 10, 16);
                    
                    // Missile pods / fuel tanks
                    ctx.fillStyle = '#3a3d35';
                    ctx.beginPath();
                    ctx.ellipse(10, -28, 16, 6, 0, 0, Math.PI*2);
                    ctx.ellipse(10, 28, 16, 6, 0, 0, Math.PI*2);
                    ctx.fill();
                }

                // Cockpit Glass & Side windows
                if (i > 9 && i < 14) {
                    ctx.fillStyle = '#162e3b'; // dark tinted glass
                    // Front Windshield
                    ctx.beginPath();
                    ctx.moveTo(25, -9);
                    ctx.lineTo(40, -4);
                    ctx.lineTo(40, 4);
                    ctx.lineTo(25, 9);
                    ctx.closePath();
                    ctx.fill();
                    // Side passenger/gunner windows
                    ctx.fillRect(5, -13, 12, 2);
                    ctx.fillRect(5, 11, 12, 2);
                }
            } else if (i < 19) {
                // Upper Engines and Transmission
                ctx.fillStyle = `rgb(${hlC}, ${hlC}, ${hlC})`;
                ctx.fillRect(-20, -10, 35, 20); // main engine housing
                
                // Exhaust ports (Jet turbine exhaust)
                if (i === 15 || i === 16) {
                    ctx.fillStyle = '#050505';
                    ctx.fillRect(-22, -11, 12, 5); // left exhaust
                    ctx.fillRect(-22, 6, 12, 5);  // right exhaust
                }

                // Swept back vertical stabilizer (tail fin)
                const sweepBack = (i - 13) * 1.2;
                ctx.fillStyle = `rgb(${baseC}, ${baseC}, ${baseC})`;
                ctx.fillRect(-73 - sweepBack, -2, 16, 4);
                
            } else {
                // Rotor mast
                ctx.fillStyle = '#111';
                ctx.beginPath();
                ctx.arc(0, 0, 4, 0, Math.PI*2);
                ctx.fill();
                
                // Very top tip of tail fin
                const sweepBack = (i - 13) * 1.2;
                ctx.fillStyle = '#333';
                ctx.fillRect(-73 - sweepBack, -2, 16, 4);
            }

            ctx.restore(); // Revert rotation and translation for next layer
        }
        
        // Don't spin rotors if crashed
        if (isCrashed) return;

        // Animated Tail Rotor
        ctx.save();
        ctx.translate(this.x - camera.x, this.y - camera.y - flyHeight - 19*2); // High up on tail fin
        ctx.rotate(this.rotation); 
        ctx.translate(-82, 3); // Position on the swept back fin
        
        // Spin tail rotor realistically using pseudo-3D perspective squeeze
        ctx.scale(0.15, 1); // Squeeze horizontally
        ctx.rotate(window.rotorAngle * 2); // Spin slightly faster than main rotor
        
        // Disc blur
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI*2);
        ctx.fill();
        
        // 4 blades
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#222';
        ctx.beginPath();
        ctx.moveTo(-14, 0); ctx.lineTo(14, 0);
        ctx.moveTo(0, -14); ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.restore();

        // Main Rotor (4 blades for UH-60)
        ctx.save();
        ctx.translate(this.x - camera.x, this.y - camera.y - flyHeight - 25*2); // above mast
        window.rotorAngle = (window.rotorAngle || 0) + 0.6;
        ctx.rotate(window.rotorAngle);
        
        // Fast blur disc
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.beginPath();
        ctx.arc(0, 0, 65, 0, Math.PI * 2);
        ctx.fill();
        
        // Blades
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1e211e';
        ctx.beginPath();
        ctx.moveTo(-65, 0); ctx.lineTo(65, 0);
        ctx.moveTo(0, -65); ctx.lineTo(0, 65);
        ctx.stroke();
        
        ctx.restore();
    }
}

class Bullet extends Entity {
    constructor(x, y, vx, vy) {
        super(x, y, 4);
        this.vx = vx;
        this.vy = vy;
        this.damage = 25;
        this.lifeTime = 2; // seconds
    }

    update(dt) {
        super.update(dt);
        this.lifeTime -= dt;
        if (this.lifeTime <= 0) this.markedForDeletion = true;
    }

    draw(ctx, camera) {
        const flyHeight = 60; // Bullets fly at chopper height
        
        ctx.save();
        ctx.translate(this.x - camera.x, this.y - camera.y - flyHeight);
        ctx.rotate(Math.atan2(this.vy, this.vx));
        
        // 3D Bullet: A small cylinder
        ctx.fillStyle = '#FFD700'; // Gold core
        ctx.fillRect(-4, -2, 8, 4);
        ctx.fillStyle = '#FFA500'; // Orange tip
        ctx.fillRect(4, -2, 4, 4);
        
        ctx.restore();
    }
}

class Zombie extends Entity {
    constructor(x, y) {
        super(x, y, 15);
        this.speed = 80 + Math.random() * 40;
        this.health = 50;
        this.z = 0;
        this.vz = 0;
        this.jumpTimer = Math.random() * 2; // Randomize initial jump ability
    }

    update(dt, player) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist > 0) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        }

        this.walkCycle = (this.walkCycle || 0) + this.speed * dt * 0.2;
        const wobble = Math.sin(this.walkCycle) * 0.15;

        this.rotation = Math.atan2(dy, dx) + wobble;
        
        // JUMP LOGIC: Jump up to attack helicopter
        this.jumpTimer -= dt;
        if (dist < 100 && this.z <= 0 && this.jumpTimer <= 0) {
            this.vz = 180; // strong jump up
            this.jumpTimer = 3.0 + Math.random(); // wait before next leap
        }
        
        if (this.z > 0 || this.vz !== 0) {
            this.vz -= 350 * dt; // gravity
            this.z += this.vz * dt;
            if (this.z < 0) {
                this.z = 0;
                this.vz = 0;
            }
        }
        
        super.update(dt);
    }

    draw(ctx, camera) {
        // Ground shadow (drawn flat), shrinks when jumping
        ctx.save();
        ctx.translate(this.x - camera.x + 5, this.y - camera.y + 5);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        const shadowScale = Math.max(0.1, 1 - this.z*0.015);
        ctx.scale(shadowScale, shadowScale);
        ctx.ellipse(0, 0, 15, 12, this.rotation, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();

        // 3D VOXEL RENDERING FOR ZOMBIE
        const bob = Math.abs(Math.sin(this.walkCycle)) * 2; // entire body bobs up and down when walking
        const legSwing = Math.sin(this.walkCycle) * 6; // legs swing opposite
        
        for (let i = 0; i < 16; i++) {
            ctx.save();
            ctx.translate(this.x - camera.x, this.y - camera.y - i*1.2 - bob - this.z); // Add Z altitude
            ctx.rotate(this.rotation);
            
            // Simple lighting
            const val = 30 + i*4;
            
            if (i < 6) {
                // Legs / Pants
                ctx.fillStyle = '#223344'; // Jeans color
                // Left leg (swings back tracking legSwing)
                ctx.fillRect(-6, -6 - legSwing, 6, 8);
                // Right leg (swings forward tracking legSwing)
                ctx.fillRect(-6, 2 + legSwing, 6, 8);
            } else if (i < 13) {
                // Torso / Dirty Shirt
                ctx.fillStyle = `rgb(${val}, ${val+10}, ${val})`;
                ctx.fillRect(-5, -7, 12, 14);
                
                // Shoulders
                if (i > 10) {
                    ctx.fillStyle = `rgb(${val-10}, ${val}, ${val-10})`;
                    ctx.fillRect(-3, -9, 8, 18);
                }
                
                // Arms reaching out (positioned at shoulder height)
                if (i > 9 && i <= 11) {
                    const armOsc = Math.sin(this.walkCycle) * 3;
                    ctx.fillStyle = `rgb(${val}, ${val+10}, ${val})`;
                    
                    // Left Arm Geometry
                    ctx.fillRect(4 + armOsc, -11, 14, 4);
                    // Right Arm Geometry
                    ctx.fillRect(4 - armOsc, 7, 14, 4);
                    
                    // Bloody Hands at the end of arms
                    ctx.fillStyle = '#600000';
                    ctx.fillRect(18 + armOsc, -11, 4, 4);
                    ctx.fillRect(18 - armOsc, 7, 4, 4);
                }
            } else {
                // Head (sticking slightly forward)
                ctx.fillStyle = `rgb(${val*0.7}, ${val*1.2}, ${val*0.6})`; // Rotting skin
                ctx.beginPath();
                ctx.arc(4, 0, 6, 0, Math.PI * 2);
                ctx.fill();
                
                // Hair (top few slices)
                if (i > 14) {
                    ctx.fillStyle = '#111';
                    ctx.beginPath();
                    ctx.arc(3, 0, 5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            ctx.restore(); // Revert rotation/translation for next slice
        }
    }
}

class Particle extends Entity {
    constructor(x, y, color) {
        super(x, y, Math.random() * 3 + 2);
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 200 + 50;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.color = color;
        this.lifeTime = Math.random() * 0.4 + 0.1;
        this.initialLifeTime = this.lifeTime;
        // Blood and sparks start high and fall!
        this.z = 40 + Math.random() * 20; 
        this.vz = (Math.random() - 0.5) * 50; 
    }

    update(dt) {
        super.update(dt);
        this.vx *= 0.92; // Friction
        this.vy *= 0.92;
        
        // Gravity for Z axis so blood falls to ground
        this.vz -= 100 * dt; 
        this.z += this.vz * dt;
        if (this.z < 0) this.z = 0; // Hit ground
        
        this.lifeTime -= dt;
        if (this.lifeTime <= 0) this.markedForDeletion = true;
    }

    draw(ctx, camera) {
        ctx.globalAlpha = this.lifeTime / this.initialLifeTime;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        
        ctx.save();
        // Extrude particle upwards by its Z offset
        ctx.translate(this.x - camera.x, this.y - camera.y - this.z);
        
        const speed = Math.sqrt(this.vx*this.vx + this.vy*this.vy);
        if (speed > 50) {
            ctx.rotate(Math.atan2(this.vy, this.vx));
            ctx.ellipse(0, 0, this.radius * 2, this.radius / 1.5, 0, 0, Math.PI * 2);
        } else {
            ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
        
        ctx.globalAlpha = 1.0;
    }
}
