![Air Canvas — Gesture drawing](./cover.svg)

Try signing your name in the air. Hold up your index finger to draw the first letter, then close your hand before moving to the next one. That pause keeps the letters from running together.

| Gesture | Action |
| :--- | :--- |
| Index finger up | Draw |
| Index and middle fingers up | Point at a colour or tool |
| Four fingers extended | Erase part of the drawing |
| Closed hand | Pause between strokes |

## Open the canvas

Run `python -m http.server 8000` in this directory, open [localhost:8000](http://localhost:8000) and allow camera access. The hand tracker downloads from a CDN, so the first load needs a connection.

Choose **Save PNG** to export the drawing without the camera feed. Resizing the window resets the canvas.

To change how the brush responds, start with [onResults in script.js](script.js). The hand tracker reads finger positions on each frame. The toolbar uses the same actions for gestures, clicks and keyboard input.
