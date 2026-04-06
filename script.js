const canvas = document.getElementById('simCanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const width = 240;
const height = 160;
canvas.width = width;
canvas.height = height;

const E = { AIR: 0, WALL: 1, SAND: 2, WATER: 3, WOOD: 4, COAL: 5, FIRE: 6, SMOKE: 7, GAS: 9, LAVA: 12 };
const grid = new Uint8Array(width * height);
const life = new Float32Array(width * height); // Used for health/heat
const updated = new Uint32Array(width * height);
const oxygen = new Float32Array(width * height).fill(100);
const imageData = ctx.createImageData(width, height);

let frame = 0;
let isPaused = false;
let o2Enabled = false;
let currentType = 2;
let brushSize = 6;
let speed = 50;

// Presets
function loadPreset(name) {
    grid.fill(0); life.fill(0); oxygen.fill(100);
    if (name === 'backdraft') {
        // Build a sealed room
        for(let x=50; x<150; x++) { set(x, 50, E.WALL); set(x, 110, E.WALL); }
        for(let y=50; y<111; y++) { set(50, y, E.WALL); set(150, y, E.WALL); }
        // Fill with wood and small fire
        for(let x=60; x<140; x++) for(let y=100; y<110; y++) { set(x,y,E.WOOD); life[y*width+x]=400; }
        set(100, 95, E.FIRE); life[95*width+100] = 100;
        o2Enabled = true; document.getElementById('o2Toggle').checked = true;
    } else if (name === 'gasLeak') {
        for(let x=50; x<150; x++) for(let y=50; y<110; y++) set(x,y,E.GAS);
        for(let x=45; x<155; x++) { set(x,45,E.WALL); set(x,115,E.WALL); }
        for(let y=45; y<116; y++) { set(45,y,E.WALL); set(155,y,E.WALL); }
    }
}

function set(x, y, type) {
    if (x<0 || x>=width || y<0 || y>=height) return;
    grid[y*width+x] = type;
}

function update() {
    frame++;
    
    // Process Oxygen Diffusion (Every 2nd frame)
    if (o2Enabled && frame % 2 === 0) {
        // Use a temporary array for diffusion to avoid directional bias in a single pass
        // For efficiency in a JS sim, we'll just do a quick neighbor average
        for (let i = 0; i < grid.length; i++) {
            if (grid[i] === E.WALL) { oxygen[i] = 0; continue; }
            
            // Background re-oxygenation from AIR
            if (grid[i] === E.AIR) {
                oxygen[i] = Math.min(100, oxygen[i] + 2);
            }

            // Simple diffusion: pull from neighbors
            let x = i % width;
            let y = Math.floor(i / width);
            
            // Check 4 neighbors
            if (x > 0) oxygen[i] += (oxygen[i-1] - oxygen[i]) * 0.1;
            if (x < width - 1) oxygen[i] += (oxygen[i+1] - oxygen[i]) * 0.1;
            if (y > 0) oxygen[i] += (oxygen[i-width] - oxygen[i]) * 0.1;
            if (y < height - 1) oxygen[i] += (oxygen[i+width] - oxygen[i]) * 0.1;
        }
    }

    for (let y = height - 1; y >= 0; y--) {
        let xDir = (frame % 2 === 0) ? 1 : -1;
        for (let x = (xDir === 1 ? 0 : width - 1); x >= 0 && x < width; x += xDir) {
            let i = y * width + x;
            let type = grid[i];
            if (type === E.AIR || updated[i] === frame) continue;
            updated[i] = frame;

            switch(type) {
                case E.SAND: updateFalling(x, y, i, true); break;
                case E.WATER: updateLiquid(x, y, i); break;
                case E.FIRE: updateFire(x, y, i); break;
                case E.SMOKE: updateGas(x, y, i, 0.01); break;
                case E.GAS: updateGas(x, y, i, 0.05); break;
                case E.WOOD: updateSolid(x, y, i, 400); break;
                case E.COAL: updateSolid(x, y, i, 1000); break;
                case E.LAVA: updateLava(x, y, i); break;
            }
        }
    }
}

function updateFalling(x, y, i, isHeavy) {
    if (move(x, y, x, y+1)) return;
    let d = Math.random() < 0.5 ? 1 : -1;
    if (move(x, y, x+d, y+1)) return;
    if (move(x, y, x-d, y+1)) return;
}

function updateLiquid(x, y, i) {
    if (move(x, y, x, y+1)) return;
    let d = Math.random() < 0.5 ? 1 : -1;
    if (move(x, y, x+d, y+1)) return;
    if (move(x, y, x+d, y)) return;
    if (move(x, y, x-d, y)) return;
}

function updateGas(x, y, i, riseProb) {
    // Smoke dissipation
    if (grid[i] === E.SMOKE) {
        if (y === 0 || Math.random() < 0.01) { grid[i] = E.AIR; return; }
        // Dissipate faster near walls
        let dx = Math.floor(Math.random()*3)-1;
        let dy = Math.floor(Math.random()*3)-1;
        if (nx(x+dx) && ny(y+dy)) {
            if (grid[(y+dy)*width + (x+dx)] === E.WALL && Math.random() < 0.2) {
                grid[i] = E.AIR; return;
            }
        }
    }

    if (Math.random() > riseProb) {
        let dx = Math.floor(Math.random()*3)-1;
        let dy = Math.floor(Math.random()*3)-1;
        move(x, y, x+dx, y+dy);
    }
}

function updateSolid(x, y, i, maxLife) {
    // Glow/Burn Logic
    if (life[i] < maxLife) {
        life[i] -= 1.0; // Faster burn once ignited
        if (o2Enabled && oxygen[i] < 5) return; // Smothered (lower threshold)
        if (Math.random() < 0.2) spawnFire(x, y); // More aggressive fire spawning
        if (life[i] <= 0) grid[i] = E.FIRE;
    }
}

function updateLava(x, y, i) {
    // Movement: Slow liquid
    if (Math.random() < 0.8) {
        if (move(x, y, x, y+1)) return;
        let d = Math.random() < 0.5 ? 1 : -1;
        if (move(x, y, x+d, y+1)) return;
        if (Math.random() < 0.2) { // Viscous sideways flow
            if (move(x, y, x+d, y)) return;
            if (move(x, y, x-d, y)) return;
        }
    }

    // Extreme Heat Radius
    for(let ox=-2; ox<=2; ox++) {
        for(let oy=-2; oy<=2; oy++) {
            if (ox === 0 && oy === 0) continue;
            let tx = x+ox, ty = y+oy;
            if (nx(tx) && ny(ty)) {
                let ni = ty*width + tx;
                let t = grid[ni];
                // Burn solids
                if (t === E.WOOD || t === E.COAL) life[ni] -= 50;
                if (t === E.GAS) { grid[ni] = E.FIRE; life[ni] = 100; }
                
                // Interaction with WATER: Turn to WALL (Stone)
                if (t === E.WATER) {
                    grid[ni] = E.SMOKE; // Water turns to steam
                    grid[i] = E.WALL;   // Lava cools to stone
                    return;
                }
            }
        }
    }
}

function updateFire(x, y, i) {
    if (o2Enabled) {
        oxygen[i] -= 0.3; // Slower consumption to allow bigger fires
        if (oxygen[i] <= 0) { grid[i] = E.SMOKE; return; }
    }
    
    life[i] -= (Math.random()*3 + 1); // Stay alive longer
    if (life[i] <= 0) { grid[i] = E.SMOKE; return; }
    
    // Convection (prioritize moving up)
    if (Math.random() < 0.3) {
        let dx = Math.floor(Math.random()*3)-1;
        if (move(x, y, x + dx, y - 1)) return;
    }

    // Spread & Heating Radius
    for(let ox=-1; ox<=1; ox++) {
        for(let oy=-1; oy<=1; oy++) {
            if (ox === 0 && oy === 0) continue;
            let tx = x+ox, ty = y+oy;
            if (nx(tx) && ny(ty)) {
                let ni = ty*width + tx;
                let t = grid[ni];
                if (t === E.WOOD || t === E.COAL) {
                    life[ni] -= 15; // Heat up solids faster
                }
                if (t === E.GAS && Math.random() < 0.5) { 
                    grid[ni] = E.FIRE; life[ni] = 60; 
                }
                if (t === E.AIR && Math.random() < 0.1) {
                    // Fire "volume" - tiny chance to spawn fire in air
                    grid[ni] = E.FIRE; life[ni] = 20;
                }
            }
        }
    }
}

function spawnFire(x, y) {
    let dx = Math.floor(Math.random()*3)-1;
    let dy = Math.floor(Math.random()*3)-1;
    if (nx(x+dx) && ny(y+dy)) {
        let ni = (y+dy)*width + (x+dx);
        if (grid[ni] === E.AIR) { grid[ni] = E.FIRE; life[ni] = 40; }
    }
}

function move(x, y, tx, ty) {
    if (!nx(tx) || !ny(ty)) return false;
    let i1 = y*width+x, i2 = ty*width+tx;
    if (grid[i2] === E.AIR || (grid[i1] === E.SAND && grid[i2] === E.WATER)) {
        let t = grid[i1]; grid[i1] = grid[i2]; grid[i2] = t;
        let l = life[i1]; life[i1] = life[i2]; life[i2] = l;
        return true;
    }
    return false;
}

const nx = x => x>=0 && x<width;
const ny = y => y>=0 && y<height;

function render() {
    let d = imageData.data;
    for (let i = 0; i < grid.length; i++) {
        let t = grid[i];
        let idx = i * 4;
        d[idx+3] = 255;
        
        switch(t) {
            case E.AIR: d[idx]=0; d[idx+1]=0; d[idx+2]=0; break;
            case E.WALL: d[idx]=80; d[idx+1]=80; d[idx+2]=80; break;
            case E.SAND: d[idx]=230; d[idx+1]=200; d[idx+2]=100; break;
            case E.WATER: d[idx]=40; d[idx+1]=100; d[idx+2]=220; break;
            case E.WOOD: 
                let woodC = life[i] < 400 ? 50 : 100;
                d[idx]=woodC; d[idx+1]=woodC*0.6; d[idx+2]=woodC*0.3; break;
            case E.COAL: 
                // Coal color: Lighter (70) and glows orange (255, 100, 0) as life drops
                let heat = Math.max(0, (1000 - life[i]) / 1000);
                d[idx]= 70 + (heat * 185); 
                d[idx+1]= 70 + (heat * 30); 
                d[idx+2]= 70 - (heat * 70); 
                break;
            case E.FIRE: 
                d[idx]=255; d[idx+1]=Math.random()*150; d[idx+2]=0; break;
            case E.SMOKE: 
                let s = 40 + (o2Enabled ? oxygen[i]*0.5 : 0);
                d[idx]=s; d[idx+1]=s; d[idx+2]=s; break;
            case E.GAS: 
                let g = 80 + (Math.sin(frame*0.1 + i*0.5) * 20);
                d[idx]=g*0.8; d[idx+1]=g; d[idx+2]=g*0.4; break;
        }
    }
    ctx.putImageData(imageData, 0, 0);
}

// Interaction
let isDrawing = false;
const getMouse = e => {
    const r = canvas.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) * (width/r.width)), y: Math.floor((e.clientY - r.top) * (height/r.height)) };
};

function paint(e) {
    let m = getMouse(e);
    for(let i=-brushSize; i<=brushSize; i++) {
        for(let j=-brushSize; j<=brushSize; j++) {
            if (i*i+j*j < brushSize*brushSize) {
                let tx = m.x+i, ty = m.y+j;
                if (nx(tx) && ny(ty)) {
                    let idx = ty*width+tx;
                    // Only override if drawing AIR (erase) or if target is AIR
                    if (currentType === E.AIR || grid[idx] === E.AIR) {
                        grid[idx] = currentType;
                        life[idx] = currentType === E.WOOD ? 400 : (currentType === E.COAL ? 1000 : 100);
                    }
                }
            }
        }
    }
}

canvas.onmousedown = (e) => { isDrawing = true; paint(e); };
window.onmouseup = () => isDrawing = false;
window.onmousemove = e => {
    if (isDrawing) paint(e);
};

document.querySelectorAll('.tool-btn[data-type]').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tool-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    currentType = parseInt(b.dataset.type);
});
document.getElementById('o2Toggle').onchange = e => {
    o2Enabled = e.target.checked;
    document.getElementById('o2Status').innerText = o2Enabled ? "ON" : "OFF";
};
document.getElementById('simSpeed').oninput = e => speed = e.target.value;
document.getElementById('brushSize').oninput = e => brushSize = e.target.value;
document.getElementById('pauseBtn').onclick = () => isPaused = !isPaused;

let last = 0, acc = 0;
function loop(t) {
    let dt = t - last; last = t;
    if (!isPaused) {
        acc += dt;
        while(acc > (1000/speed)) { update(); acc -= (1000/speed); }
    }
    render();
    document.getElementById('stats').firstChild.textContent = `FPS: ${Math.round(1000/dt)}`;
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
