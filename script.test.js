const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(require.resolve('./script.js'), 'utf8');

// Exercise the browser entry point with a deterministic camera and clock.
function studio({ offline = false } = {}) {
    const elements = {};
    const calls = [];
    let receive, resize, now = 0;
    const context = {
        beginPath() {},
        moveTo(x, y) { this.from = [x, y]; },
        lineTo(x, y) { this.to = [x, y]; },
        stroke() { calls.push(['stroke', this.globalCompositeOperation, this.from, this.to, this.strokeStyle]); },
        arc(x, y) { this.center = [x, y]; },
        fill() { calls.push(['dot', this.globalCompositeOperation, this.center]); },
        clearRect() { calls.push(['clear']); },
        drawImage(image, ...args) { calls.push(['copy', image.id, ...args]); }
    };
    function make(id) {
        return {
            id, style: {}, classList: { toggle() {} },
            dataset: { color: { 'btn-red': '#FF0000', 'btn-green': '#00FF00', 'btn-blue': '#0000FF' }[id] },
            setAttribute() {}, getContext: () => context,
            getBoundingClientRect() {
                const left = id === 'btn-clear' ? 450 : id === 'btn-red' ? 200 : 900;
                return { left, top: 0, width: 100, height: 100, right: left + 100, bottom: 100 };
            },
            click() { if (this.onclick) this.onclick(); else calls.push(['download', this.download, this.href]); },
            toDataURL(type) { return id + ':' + type; }
        };
    }
    const document = {
        getElementById: id => elements[id] ??= make(id),
        createElement: make,
        body: { append() {} }
    };
    const window = { innerWidth: 1000, innerHeight: 1000, addEventListener(type, fn) { if (type === 'resize') resize = fn; } };
    const env = { window, document, performance: { now: () => now }, setTimeout: fn => fn() };
    if (!offline) {
        env.Hands = class { setOptions() {} onResults(fn) { receive = fn; } };
        env.Camera = class { async start() {} };
    }
    vm.runInNewContext(source, env);
    function frame(mode, x, y, time = 0) {
        now = time;
        if (mode === 'lost') return receive({ multiHandLandmarks: [] });
        const raised = { draw: 1, select: 2, erase: 4, pause: 0 }[mode];
        const points = Array.from({ length: 21 }, () => ({}));
        [8, 12, 16, 20].forEach((tip, i) => {
            points[tip] = { x: 1 - x / 1000, y: y / 1000, z: 0.05 };
            points[tip - 2].y = points[tip].y + (i < raised ? 0.1 : -0.1);
        });
        receive({ multiHandLandmarks: [points] });
    }
    return { frame, calls, elements, resize: (w, h) => {
        window.innerWidth = w; window.innerHeight = h; resize();
    }};
}

test('a new stroke starts at the fingertip after the hand pauses or leaves', () => {
    const { calls, frame } = studio();
    frame('draw', 100, 100);
    frame('pause', 200, 200);
    frame('draw', 750, 750);
    assert.deepEqual(calls.at(-1)[2], [750, 750]);
    frame('lost');
    frame('draw', 250, 250);
    assert.deepEqual(calls.at(-1)[2], [250, 250]);
});

test('briefly crossing Clear leaves ink intact and a sustained hold clears just once', () => {
    const { calls, frame } = studio();
    frame('select', 500, 50, 0);
    frame('lost');
    frame('select', 500, 50, 900);
    assert.deepEqual(calls, []);
    frame('select', 500, 50, 1800);
    frame('select', 500, 50, 2800);
    assert.deepEqual(calls, [['clear']]);
});

test('colour selection adds no marks and the brush follows the mirrored camera crop', () => {
    const { frame, calls, elements } = studio();
    frame('select', 250, 50);
    assert.deepEqual(calls, []);
    Object.assign(elements.input_video, { videoWidth: 2000, videoHeight: 1000 });
    frame('draw', 625, 500);
    frame('draw', 750, 500);
    assert.deepEqual(calls.at(-1), ['stroke', 'source-over', [750, 500], [875, 500], '#FF0000']);
});

test('fast eraser movements clear a continuous path, never a bridge to the previous stroke', () => {
    const { frame, calls } = studio();
    frame('draw', 100, 100);
    frame('erase', 250, 250);
    frame('erase', 750, 750);
    assert.deepEqual(calls.at(-1).slice(0, 4), ['stroke', 'destination-out', [250, 250], [500, 500]]);
});

test('resizing keeps the full drawing centred without stretching it', () => {
    const { frame, calls, resize } = studio();
    frame('draw', 500, 500);
    resize(1200, 600);
    assert.deepEqual(calls.slice(-2), [
        ['copy', 'output_canvas', 0, 0], ['copy', 'canvas', 300, 0, 600, 600]
    ]);
    resize(1000, 1000);
    assert.deepEqual(calls.at(-1), ['copy', 'canvas', 0, 0, 1000, 1000]);
});

test('clearing after resize discards the old bitmap', () => {
    const { frame, calls, resize, elements } = studio();
    frame('draw', 500, 500);
    resize(1200, 600);
    elements['btn-clear'].click();
    resize(1000, 1000);
    assert.deepEqual(calls.at(-2), ['copy', 'output_canvas', 0, 0]);
});

test('the PNG download uses the drawing layer and never includes camera pixels', () => {
    const { elements, calls } = studio();
    elements['btn-magic'].click();
    assert.deepEqual(calls, [['download', 'air-canvas.png', 'output_canvas:image/png']]);
});

test('missing tracker scripts show a recoverable error', () => {
    assert.match(studio({ offline: true }).elements.status.innerText, /reload/i);
});
