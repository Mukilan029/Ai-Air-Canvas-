![Air Canvas — Gesture drawing](./cover.svg)

Try signing your name in the air. Hold up your index finger to draw the first letter, then close your hand before moving to the next one. That pause keeps the letters from running together.

| Gesture | Action |
| :--- | :--- |
| Index finger up | Draw |
| Index and middle fingers up | Point at a colour, or hold over **Clear** for ¾ of a second |
| Four fingers extended | Erase part of the drawing |
| Closed hand | Pause between strokes |

## Open the canvas

Run `python -m http.server 8000` in this directory, open [localhost:8000](http://localhost:8000) and allow camera access. The hand tracker downloads from a CDN, so the first load needs a connection.

Choose **Save PNG** to export the drawing without the camera feed. The sketch stays centred when you resize the window.

To change how the brush responds, start with [onResults in script.js](script.js). The hand tracker reads finger positions on each frame. Use Tab and Enter to operate the toolbar without a mouse. Saving needs a click or key press so moving your hand across the toolbar never starts a download.

## Test without a webcam

Run `node --test script.test.js` with Node.js 20 or later. The tests feed hand positions into the drawing code and check the canvas operations, including pauses, erasing and resizing. To check the actual camera alignment, draw near each edge of the preview and compare your fingertip with the end of the stroke.
