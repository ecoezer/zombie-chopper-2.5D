const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let lastTime = 0;
let gameState = 'MENU'; // MENU, PLAYING, GAMEOVER

let worldMap, camera, player;
let bullets = [];
let zombies = [];
let particles = [];
let score = 0;
let targetScore = 50;
let spawnTimer = 0;

// UI Elements
const mainMenu = document.getElementById('main-menu');
const hud = document.getElementById('hud');
const gameOverScreen = document.getElementById('game-over');
const scoreEl = document.getElementById('score');
const finalScoreEl = document.getElementById('final-score');
const healthBar = document.getElementById('health-bar');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (camera) {
        camera.width = 4000;
        camera.height = 4000;
    }
}

window.addEventListener('resize', resize);
resize();
Input.init();

function startGame() {
    gameState = 'PLAYING';
    mainMenu.classList.remove('active');
    gameOverScreen.classList.remove('active');
    hud.classList.add('active');

    worldMap = new WorldMap(4000, 4000);
    camera = new Camera(canvas, 4000, 4000);
    player = new Player(2000, 2000); // Start in middle

    bullets = [];
    zombies = [];
    particles = [];
    score = 0;
    scoreEl.innerText = score;
    updateHealthBar();

    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function updateHealthBar() {
    const p = Math.max(0, player.health / player.maxHealth * 100);
    healthBar.style.width = p + '%';
    
    if (p > 50) healthBar.style.background = 'linear-gradient(90deg, #ff0000 0%, #00ff00 100%)';
    else if (p > 25) healthBar.style.background = '#ff9900';
    else healthBar.style.background = '#ff0000';
}

function spawnZombie() {
    // Spawn mostly outside camera view
    let angle = Math.random() * Math.PI * 2;
    let dist = Math.max(canvas.width, canvas.height) + 100;
    let zx = player.x + Math.cos(angle) * dist;
    let zy = player.y + Math.sin(angle) * dist;

    // Constrain to map bounds
    zx = Math.max(15, Math.min(zx, worldMap.width - 15));
    zy = Math.max(15, Math.min(zy, worldMap.height - 15));

    zombies.push(new Zombie(zx, zy));
}


function endGame(win) {
    gameState = 'GAMEOVER';
    hud.classList.remove('active');
    gameOverScreen.classList.add('active');
    
    if (win) {
        endTitle.innerText = "MISSION ACCOMPLISHED";
        endTitle.style.color = "#00ff00";
        endDesc.innerText = "All zombies cleared from the sector.";
    } else {
        endTitle.innerText = "MISSION FAILED";
        endTitle.style.color = "var(--primary)";
        endDesc.innerText = "The helicopter was destroyed.";
    }
    
    finalScoreEl.innerText = score;
}

function update(dt) {
    // Player Rotation aiming at mouse
    const worldMouse = camera.screenToWorld(Input.mouse.x, Input.mouse.y);
    player.rotation = Math.atan2(worldMouse.y - player.y, worldMouse.x - player.x);

    // Shooting
    if (!player.dead) {
        player.lastShot += dt;
        if (Input.mouse.down && player.lastShot >= player.fireRate) {
            player.lastShot = 0;
            const bulletSpeed = 1000;
            
            // Add spread
            const spread = (Math.random() - 0.5) * 0.1;
            const angle = player.rotation + spread;

            // Position at nose of chopper
            const bx = player.x + Math.cos(player.rotation) * 20;
            const by = player.y + Math.sin(player.rotation) * 20;

            bullets.push(new Bullet(bx, by, Math.cos(angle) * bulletSpeed, Math.sin(angle) * bulletSpeed));
            
            // Bullet casing / flame particle
            let particle = new Particle(bx, by, '#ffaa00');
            particle.z = player.z; 
            particle.lifeTime = 0.1;
            particles.push(particle);

            // Muzzle Flash (Global Composite Operation Lighter)
            let flash = new Particle(bx, by, '#ffffff');
            flash.z = player.z;
            flash.lifeTime = 0.05;
            flash.isFlash = true;
            flash.vx = player.vx; flash.vy = player.vy; // stick to chopper
            particles.push(flash);
        }
    }

    player.update(dt, worldMap.width, worldMap.height);
    camera.follow(player);

    bullets.forEach(b => b.update(dt));
    zombies.forEach(z => z.update(dt, player));
    particles.forEach(p => p.update(dt));

    checkCollisions(dt); // pass dt just in case

    // Spawn logic
    spawnTimer -= dt;
    if (spawnTimer <= 0 && zombies.length < 50) {
        spawnZombie();
        spawnTimer = Math.max(0.5, 2.0 - (score * 0.05)); // Gets faster
    }

    // Cleaning arrays
    bullets = bullets.filter(b => !b.markedForDeletion);
    zombies = zombies.filter(z => !z.markedForDeletion);
    particles = particles.filter(p => !p.markedForDeletion);
}

// Modify checkCollisions to take dt
function checkCollisions(dt) {
    // Bullets hit Zombies
    bullets.forEach(b => {
        zombies.forEach(z => {
            if (b.markedForDeletion || z.markedForDeletion) return;
            const dx = b.x - z.x;
            const dy = b.y - z.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < b.radius + z.radius) {
                b.markedForDeletion = true;
                z.health -= b.damage;
                
                // Blood particles starting high (z=40-60) from bullet impact
                for(let i=0; i<8; i++) {
                    let particle = new Particle(b.x, b.y, '#aa0000');
                    particle.z = 10 + Math.random() * 20; // lower than chopper, zombi height
                    particles.push(particle);
                }

                if (z.health <= 0) {
                    z.markedForDeletion = true;
                    worldMap.addBlood(z.x, z.y);
                    score++;
                    scoreEl.innerText = score;
                    if (score >= targetScore) {
                        endGame(true);
                    }
                }
            }
        });
    });

    // Zombies hit Player (If they jump high enough!)
    zombies.forEach(z => {
        if (z.markedForDeletion || player.dead) return;
        const dx = player.x - z.x;
        const dy = player.y - z.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        // Zombi needs to jump to reach chopper physically
        const zombiReachAltitude = z.z + 30; // 30 is zombie height
        const chopperAltitude = player.z - 20; // 20 is bottom of chopper
        
        if (dist < player.radius + z.radius && zombiReachAltitude > chopperAltitude) {
            player.health -= 50 * dt; // Massive damage increase!
            updateHealthBar();
            
            // Push player visually slightly indicating collision
            player.x += (Math.random()-0.5) * 5;
            player.y += (Math.random()-0.5) * 5;

            if (player.health <= 0 && !player.dead) {
                player.dead = true;
                
                // MASSIVE EXPLOSION PARTICLES
                for(let i=0; i<150; i++) {
                    const c = Math.random() > 0.5 ? '#ff2200' : (Math.random() > 0.5 ? '#111' : '#ff9900');
                    let particle = new Particle(player.x, player.y, c);
                    particle.z = player.z + (Math.random()-0.5)*20; 
                    particle.vz = (Math.random()-0.2) * 200; // Explode up and out
                    particle.lifeTime = 1.5 + Math.random();
                    particles.push(particle);
                }
                
                // Explode zombie too
                z.markedForDeletion = true;
                
                // Delay actual end screen so player can watch it crash
                setTimeout(() => endGame(false), 3000);
            }
        }
    });

    // Prevent zombies stacking completely
    for (let i = 0; i < zombies.length; i++) {
        for (let j = i + 1; j < zombies.length; j++) {
            const z1 = zombies[i];
            const z2 = zombies[j];
            const dx = z2.x - z1.x;
            const dy = z2.y - z1.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            const minDist = z1.radius + z2.radius;
            if (dist < minDist && dist > 0) {
                const overlap = minDist - dist;
                const adjustX = (dx / dist) * overlap * 0.5;
                const adjustY = (dy / dist) * overlap * 0.5;
                z1.x -= adjustX;
                z1.y -= adjustY;
                z2.x += adjustX;
                z2.y += adjustY;
            }
        }
    }

    // Zombies avoid Trees
    zombies.forEach(z => {
        worldMap.bushes.forEach(tree => {
            const dx = z.x - tree.x;
            const dy = z.y - tree.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            // The solid trunk radius is roughly tree.r * 0.4.
            // But we want them to generally walk around the whole tree so it looks like they avoid the bush part.
            // Let's make avoidance radius slightly less than the visual leaves radius so they can clip a tiny bit.
            const avoidanceRadius = tree.r * 0.8;
            const minDist = z.radius + avoidanceRadius;
            
            if (dist < minDist && dist > 0) {
                const overlap = minDist - dist;
                z.x += (dx / dist) * overlap;
                z.y += (dy / dist) * overlap;
            }
        });
    });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    
    // Pseudo-Isometric Tilt
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.translate(cx, cy);
    ctx.scale(1, 0.75); // Squeeze Y axis
    ctx.translate(-cx, -cy);

    worldMap.draw(ctx, camera);
    
    // Make sure entities are sorted by Y coordinate for proper depth overlay
    const allEntities = [...particles, ...bullets, ...zombies, player];
    allEntities.sort((a, b) => a.y - b.y);
    
    allEntities.forEach(e => e.draw(ctx, camera));

    ctx.restore(); // Remove tilt for UI/crosshair

    // Draw Crosshair explicitly
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Input.mouse.x - 10, Input.mouse.y);
    ctx.lineTo(Input.mouse.x + 10, Input.mouse.y);
    ctx.moveTo(Input.mouse.x, Input.mouse.y - 10);
    ctx.lineTo(Input.mouse.x, Input.mouse.y + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Input.mouse.x, Input.mouse.y, 5, 0, Math.PI * 2);
    ctx.stroke();
}

function gameLoop(timestamp) {
    if (gameState !== 'PLAYING') return;

    let dt = (timestamp - lastTime) / 1000;
    if (dt > 0.1) dt = 0.1; // cap dt for lag spikes
    lastTime = timestamp;

    update(dt);
    draw();

    if (gameState === 'PLAYING') {
        requestAnimationFrame(gameLoop);
    }
}
