

const isMirrored = true; 

const videoElement = document.getElementById('input_video');
const canvasElement = document.getElementById('output_canvas');
canvasElement.style.transform = "none";
const canvasCtx = canvasElement.getContext('2d');
const statusText = document.getElementById('status');

let drawColor = '#00FF00';
let canvasWidth = window.innerWidth;
let canvasHeight = window.innerHeight;
let lastX = 0, lastY = 0;


// Define UI Buttons
let buttons = [
    { el: document.getElementById('btn-green'), action: 'color', val: '#00FF00' },
    { el: document.getElementById('btn-red'), action: 'color', val: '#FF0000' },
    { el: document.getElementById('btn-blue'), action: 'color', val: '#0000FF' },
    { el: document.getElementById('btn-clear'), action: 'clear' },
    { el: document.getElementById('btn-magic'), action: 'magic' }
];

function resizeCanvas() {
    canvasWidth = window.innerWidth;
    canvasHeight = window.innerHeight;
    canvasElement.width = canvasWidth;
    canvasElement.height = canvasHeight;
    
    setTimeout(() => {
        buttons.forEach(btn => {
            const rect = btn.el.getBoundingClientRect();



            btn.x = rect.left; 
            btn.y = rect.top; 
            btn.w = rect.width; 
            btn.h = rect.height;
        });
    }, 500); 
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas(); 

function handleButtonClick(btn) {
    if (btn.action === 'color') {
        drawColor = btn.val;
        buttons.forEach(b => b.el.classList.remove('active'));
        btn.el.classList.add('active');
    } else if (btn.action === 'clear') {
        canvasCtx.clearRect(0, 0, canvasWidth, canvasHeight);
    } else if (btn.action === 'magic') {
        saveDrawing();
    }
}

function saveDrawing() {
    const sheet = document.createElement('canvas');
    sheet.width = canvasWidth;
    sheet.height = canvasHeight;
    const ctx = sheet.getContext('2d');
    ctx.drawImage(canvasElement, 0, 0);
    const link = document.createElement('a');
    link.download = 'air-canvas.png';
    link.href = sheet.toDataURL('image/png');
    link.click();
}

buttons.forEach(btn => {
    btn.el.tabIndex = 0;
    btn.el.setAttribute('role', 'button');
    btn.el.setAttribute('aria-label', btn.el.innerText || btn.el.id.slice(4));
    btn.el.onclick = () => handleButtonClick(btn);
    btn.el.onkeydown = event => {
        if (['Enter', ' '].includes(event.key)) {
            event.preventDefault();
            btn.el.click();
        }
    };
});

const pointer = document.createElement('div');
pointer.style.cssText = 'position:fixed;z-index:25;width:20px;height:20px;border:2px solid white;border-radius:50%;box-shadow:0 0 0 1px #161616;pointer-events:none;transform:translate(-50%,-50%)';
pointer.hidden = true;
document.body.append(pointer);
let drawing = false;

function onResults(results) {
    pointer.hidden = true;
    

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
        statusText.innerText = "Hold one hand in view";
        drawing = false;
        lastX = 0; lastY = 0;
        return;
    }

    const landmarks = results.multiHandLandmarks[0];
    const indexTip = landmarks[8];

    let rawX;
    if (isMirrored) {
        // Invert X for Mirror effect (Right moves Right)
        rawX = (1 - indexTip.x) * canvasWidth;
    } else {
        // Normal Camera mode (Right moves Left)
        rawX = indexTip.x * canvasWidth;
    }
    
    let rawY = indexTip.y * canvasHeight;
    // Match the centred crop applied to the webcam by object-fit: cover.
    if (videoElement.videoWidth && videoElement.videoHeight) {
        const scale = Math.max(canvasWidth / videoElement.videoWidth, canvasHeight / videoElement.videoHeight);
        rawX = canvasWidth / 2 + (rawX / canvasWidth - .5) * videoElement.videoWidth * scale;
        rawY = canvasHeight / 2 + (indexTip.y - .5) * videoElement.videoHeight * scale;
    }

    // Smoothing Logic
    const alpha = 0.5; 
    const x = lastX === 0 ? rawX : lastX + alpha * (rawX - lastX);
    const y = lastY === 0 ? rawY : lastY + alpha * (rawY - lastY);

    // Detect Fingers Up
    const indexUp = indexTip.y < landmarks[6].y;
    const middleUp = landmarks[12].y < landmarks[10].y;
    const ringUp = landmarks[16].y < landmarks[14].y;
    const pinkyUp = landmarks[20].y < landmarks[18].y;

    const isSelectionMode = indexUp && middleUp && !ringUp && !pinkyUp; 
    const isDrawingMode = indexUp && !middleUp && !ringUp && !pinkyUp;  
    const isEraserMode = indexUp && middleUp && ringUp && pinkyUp;      

    canvasCtx.globalCompositeOperation = "source-over";

    if (!isDrawingMode) drawing = false;
    if (isSelectionMode) {
        statusText.innerText = "Point at a colour or Clear";
        pointer.hidden = false;
        pointer.style.left = x + 'px';
        pointer.style.top = y + 'px';

        buttons.forEach(btn => {
            if (x > btn.x && x < btn.x + btn.w && y > btn.y && y < btn.y + btn.h) {
                if (btn.action !== 'magic') handleButtonClick(btn);
                else statusText.innerText = 'Click Save PNG to download';
            }
        });
        lastX = x; lastY = y;
    } 

    else if (isEraserMode) {
        statusText.innerText = "Erasing";
        canvasCtx.globalCompositeOperation = "destination-out"; 
        canvasCtx.beginPath();
        canvasCtx.arc(x, y, 40, 0, 2 * Math.PI);
        canvasCtx.fillStyle = "rgba(0,0,0,1)";
        canvasCtx.fill();
        lastX = x; lastY = y;
    }

    else if (isDrawingMode) {
        statusText.innerText = "Drawing";
        const depth = Math.abs(indexTip.z);
        const dynamicSize = Math.max(3, Math.min(35, 150 * depth));

        canvasCtx.beginPath();
        canvasCtx.moveTo(drawing ? lastX : x, drawing ? lastY : y);
        drawing = true;
        canvasCtx.lineTo(x, y);
        canvasCtx.strokeStyle = drawColor;
        canvasCtx.lineWidth = dynamicSize;
        canvasCtx.lineCap = "round";
        canvasCtx.stroke();
        lastX = x; lastY = y;
    } 
    else {
        statusText.innerText = "Paused";
        lastX = x; lastY = y;
    }
}

const hands = new Hands({locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`});
hands.setOptions({
    maxNumHands: 1,
    minDetectionConfidence: 0.75,
    minTrackingConfidence: 0.75,
    modelComplexity: 1
});
hands.onResults(onResults);

const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({image: videoElement});
    },
    width: 1280,
    height: 720
});
camera.start().catch(() => {
    statusText.innerText = 'Camera unavailable. Allow access and reload.';
});
