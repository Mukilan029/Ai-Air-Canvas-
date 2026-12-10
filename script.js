const video = document.getElementById('input_video');
const canvas = document.getElementById('output_canvas');
const ctx = canvas.getContext('2d');
const statusText = document.getElementById('status');
const pointer = document.createElement('div');
pointer.style.cssText = 'position:fixed;z-index:25;width:20px;height:20px;border:2px solid white;border-radius:50%;box-shadow:0 0 0 1px #161616;pointer-events:none;transform:translate(-50%,-50%)';
pointer.hidden = true;
document.body.append(pointer);

// The video is mirrored in CSS. Hand coordinates already account for that flip.
canvas.style.transform = 'none';
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const colours = ['green', 'red', 'blue'].map(name => document.getElementById('btn-' + name));
const clear = document.getElementById('btn-clear');
const save = document.getElementById('btn-magic');
const tools = [...colours, clear, save];
const clearDelay = 750;
let ink = colours[0].dataset.color;
let previous = null;
let clearStarted = null;
let resizeSource = null;

function resetGesture() {
    previous = null;
    clearStarted = null;
    pointer.hidden = true;
}

window.addEventListener('resize', () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (!width || !height || (canvas.width === width && canvas.height === height)) return;

    // Changing the backing size resets the bitmap, even on a phone rotation.
    // Reuse the last painted bitmap throughout a resize or orientation change.
    if (!resizeSource) {
        resizeSource = document.createElement('canvas');
        resizeSource.width = canvas.width;
        resizeSource.height = canvas.height;
        resizeSource.getContext('2d').drawImage(canvas, 0, 0);
    }
    const original = resizeSource;
    canvas.width = width;
    canvas.height = height;
    const scale = Math.min(width / original.width, height / original.height);
    const w = original.width * scale;
    const h = original.height * scale;
    ctx.drawImage(original, (width - w) / 2, (height - h) / 2, w, h);
    resetGesture();
});

function chooseColour(button) {
    ink = button.dataset.color;
    for (const colour of colours) {
        colour.classList.toggle('active', colour === button);
        colour.setAttribute('aria-pressed', String(colour === button));
    }
}

function activate(button) {
    if (button === save) {
        const link = document.createElement('a');
        link.download = 'air-canvas.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    } else if (button === clear) {
        resizeSource = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        previous = null;
    } else {
        chooseColour(button);
    }
}

for (const button of tools) {
    button.tabIndex = 0;
    button.setAttribute('role', 'button');
    button.setAttribute('aria-label', button.innerText || button.id.slice(4));
    button.onclick = () => activate(button);
    button.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (!event.repeat) button.click();
        }
    };
}
chooseColour(colours[0]);

function selectAt(x, y) {
    pointer.hidden = false;
    pointer.style.left = x + 'px';
    pointer.style.top = y + 'px';
    const target = tools.find(button => {
        const box = button.getBoundingClientRect();
        return x >= box.left && x < box.right && y >= box.top && y < box.bottom;
    });

    // A hand moving across the toolbar should not wipe an entire drawing.
    if (target === clear) {
        const now = performance.now();
        clearStarted ??= now;
        if (now - clearStarted >= clearDelay) {
            activate(clear);
            clearStarted = Infinity;
        }
        return clearStarted === Infinity ? 'Cleared' : 'Hold here to clear';
    }

    clearStarted = null;
    if (target === save) return 'Click Save PNG to download';
    if (target && target.dataset.color !== ink) chooseColour(target);
    return 'Point at a colour or hold over Clear';
}

function gesture(hand) {
    const [index, middle, ring, little] = [8, 12, 16, 20].map(i => hand[i].y < hand[i - 2].y);
    if (index && middle && ring && little) return 'erase';
    if (!index || ring || little) return 'pause';
    return middle ? 'select' : 'draw';
}

function screenPoint(tip) {
    // object-fit: cover centres the video and crops its longer side.
    const width = video.videoWidth || canvas.width;
    const height = video.videoHeight || canvas.height;
    const scale = Math.max(canvas.width / width, canvas.height / height);
    return {
        x: canvas.width / 2 + (0.5 - tip.x) * width * scale,
        y: canvas.height / 2 + (tip.y - 0.5) * height * scale
    };
}

function paint(point, mode, size) {
    resizeSource = null;
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.beginPath();
    if (previous) {
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(point.x, point.y);
        ctx.strokeStyle = ink;
        ctx.lineWidth = size;
        ctx.lineCap = 'round';
        ctx.stroke();
    } else {
        ctx.arc(point.x, point.y, size / 2, 0, 2 * Math.PI);
        ctx.fillStyle = ink;
        ctx.fill();
    }
}

function onResults(results) {
    const hand = results.multiHandLandmarks?.[0];
    const mode = hand ? gesture(hand) : 'pause';
    if (mode !== previous?.mode) resetGesture();
    if (mode === 'pause') {
        statusText.innerText = hand ? 'Paused' : 'Hold one hand in view';
        return;
    }

    const tip = hand[8];
    const point = screenPoint(tip);
    if (mode === 'select') {
        statusText.innerText = selectAt(point.x, point.y);
    } else {
        if (previous) {
            point.x = (previous.x + point.x) / 2;
            point.y = (previous.y + point.y) / 2;
        }
        statusText.innerText = mode === 'draw' ? 'Drawing' : 'Erasing';
        const size = mode === 'erase' ? 80 : Math.max(3, Math.min(35, 150 * Math.abs(tip.z)));
        paint(point, mode, size);
    }
    previous = { ...point, mode };
}

async function startCamera() {
    if (typeof Hands === 'undefined' || typeof Camera === 'undefined') {
        statusText.innerText = 'Hand tracking could not load. Check your connection and reload.';
        return;
    }
    const hands = new Hands({
        locateFile: file => 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/' + file
    });
    hands.setOptions({
        maxNumHands: 1,
        minDetectionConfidence: 0.75,
        minTrackingConfidence: 0.75,
        modelComplexity: 1
    });
    hands.onResults(onResults);
    const camera = new Camera(video, {
        onFrame: async () => {
            try {
                await hands.send({ image: video });
            } catch {
                resetGesture();
                statusText.innerText = 'Hand tracking stopped. Check your connection and reload.';
                await camera.stop();
            }
        },
        width: 1280,
        height: 720
    });
    await camera.start();
}

startCamera().catch(() => {
    statusText.innerText = 'Camera unavailable. Allow access and reload.';
});
