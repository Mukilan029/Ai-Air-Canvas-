![Air Canvas — Gesture drawing](./cover.svg)

**[Open the canvas source](index.html) · [Gesture controls](script.js) · [Local setup](#try-it-locally)**

---

Draw over a live camera feed with one hand. MediaPipe tracks your fingertips and the browser draws each stroke on a transparent canvas.

| Gesture | Action |
| :--- | :--- |
| Index finger up | Draw |
| Index and middle fingers up | Point at a colour or tool |
| Four fingers extended | Erase part of the drawing |
| Closed hand | Pause between strokes |

## Try it locally

Run `python -m http.server 8000` in this directory, open [localhost:8000](http://localhost:8000) and allow camera access. The hand tracker downloads from a CDN, so the first load needs a connection.

Choose **Save PNG** to export the drawing without the camera feed. Resizing the window resets the canvas.

[Gesture logic](script.js) · [Canvas layout](index.html) · [Styles](style.css)
