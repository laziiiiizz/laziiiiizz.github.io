import { clamp, ease, mix, span } from '../lib/scroll';
import { one } from './dom';
import { onFrame, onMouse, palette, pinned, repaint, through, view, wide } from './frame';

const COLS = 240;
const ROWS = 170;

const LAND_VERTEX = `#version 300 es
in vec2 at;
uniform sampler2D land;
uniform mat4 camera;
uniform float lift;
out vec2 uv;
out float far;
void main() {
  uv = at;
  vec2 rim = smoothstep(0.0, 0.1, at) * smoothstep(0.0, 0.1, 1.0 - at);
  float height = texture(land, at).g * rim.x * rim.y;
  gl_Position = camera * vec4(at.x * 2.0 - 1.0, height * lift, (at.y * 2.0 - 1.0) * 0.72, 1.0);
  far = gl_Position.w;
}`;

// Line thickness carries the shading, as on an engraved banknote.
const LAND_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
in float far;
uniform sampler2D land;
uniform vec3 paper;
uniform vec3 ink;
uniform float lamp;
uniform float lines;
out vec4 colour;
void main() {
  float light = texture(land, uv).r;
  float tone = lamp > 0.5 ? light : 1.0 - light;
  float row = uv.y * lines;
  float off = abs(fract(row) - 0.5) * 2.0;
  float soft = fwidth(row) * 1.6;
  float width = 0.1 + tone * tone * 0.85;
  float drawn = mix(1.0 - smoothstep(width - soft, width + soft, off), width, smoothstep(0.5, 1.1, soft));
  vec2 edge = smoothstep(0.0, 0.07, uv) * smoothstep(0.0, 0.07, 1.0 - uv);
  float haze = 1.0 - smoothstep(2.2, 3.6, far);
  colour = vec4(mix(paper, ink, drawn * edge.x * edge.y * mix(0.35, 1.0, haze)), 1.0);
}`;

const TRACK_VERTEX = `#version 300 es
in vec4 at;
uniform mat4 camera;
uniform float size;
uniform float shown;
out float bad;
out float hide;
void main() {
  gl_Position = camera * vec4(at.xyz, 1.0);
  gl_PointSize = size * (at.w > 1.5 ? 2.2 : 1.0) / gl_Position.w;
  bad = at.w > 1.5 ? 1.0 : 0.0;
  hide = fract(at.w) * 1.02 > shown ? 1.0 : 0.0;
}`;

const TRACK_FRAGMENT = `#version 300 es
precision highp float;
in float bad;
in float hide;
uniform vec3 good;
uniform vec3 wrong;
uniform float round;
out vec4 colour;
void main() {
  if (hide > 0.0 || (round > 0.5 && length(gl_PointCoord - 0.5) > 0.5)) discard;
  colour = vec4(mix(good, wrong, bad), 1.0);
}`;

type Matrix = readonly number[];

function multiply(a: Matrix, b: Matrix): number[] {
  return Array.from({ length: 16 }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += (a[k * 4 + (i % 4)] ?? 0) * (b[Math.floor(i / 4) * 4 + k] ?? 0);
    return sum;
  });
}

function perspective(fov: number, aspect: number): number[] {
  const f = 1 / Math.tan(fov / 2);
  const [near, far] = [0.05, 12];
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
}

/** Orbit around a point on the ground: `pitch` looks down, `spin` walks around it. */
function orbit(pitch: number, spin: number, distance: number, target: readonly [number, number, number]): number[] {
  const [cp, sp, cs, ss] = [Math.cos(pitch), Math.sin(pitch), Math.cos(spin), Math.sin(spin)];
  const move = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -target[0], -target[1], -target[2], 1];
  const turn = [cs, 0, ss, 0, 0, 1, 0, 0, -ss, 0, cs, 0, 0, 0, 0, 1];
  const lean = [1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, -distance, 1];
  return multiply(lean, multiply(turn, move));
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const made = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Shader could not be created');
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? 'Link failed');
  return made;
}

/** An invented approach path. One report sits far from the rest. */
function track(): { points: Float32Array<ArrayBuffer>; drops: Float32Array<ArrayBuffer> } {
  const points: number[] = [];
  const drops: number[] = [];
  const total = 46;
  for (let i = 0; i < total; i++) {
    const s = i / (total - 1);
    const bad = i === 27;
    const x = mix(0.95, 0.02, s) + (bad ? 0.2 : 0);
    const z = mix(-0.5, 0.02, s ** 1.4) + (bad ? 0.3 : 0);
    const y = mix(0.62, 0.17, s);
    const tag = (bad ? 2 : 0) + s * 0.97;
    points.push(x, y, z, tag);
    if (i % 3 === 0 || bad) drops.push(x, y, z, tag, x, 0.1, z, tag);
  }
  return { points: new Float32Array(points), drops: new Float32Array(drops) };
}

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function upload(gl: WebGL2RenderingContext, image: HTMLImageElement): void {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function attach(gl: WebGL2RenderingContext, p: WebGLProgram, values: Float32Array<ArrayBuffer>, parts: number): WebGLVertexArrayObject {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(p, 'at');
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, parts, gl.FLOAT, false, 0, 0);
  return array;
}

/** A flat sheet of triangles. The vertex shader lifts it into hills. */
function sheet(): { corners: Float32Array<ArrayBuffer>; faces: Uint16Array<ArrayBuffer> } {
  const corners = new Float32Array(COLS * ROWS * 2);
  for (let r = 0; r < ROWS; r++)
    for (let q = 0; q < COLS; q++) corners.set([q / (COLS - 1), r / (ROWS - 1)], (r * COLS + q) * 2);
  const faces = new Uint16Array((COLS - 1) * (ROWS - 1) * 6);
  let n = 0;
  for (let r = 0; r < ROWS - 1; r++)
    for (let q = 0; q < COLS - 1; q++) {
      const i = r * COLS + q;
      faces.set([i, i + COLS, i + 1, i + 1, i + COLS, i + COLS + 1], n);
      n += 6;
    }
  return { corners, faces };
}

/** From straight above at 0 to low over the land at 1. */
function cameraAt(p: number, w: number, h: number): number[] {
  const pitch = mix(1.45, 0.36, p) + view.tiltY * 0.1;
  const spin = mix(0, 0.42, p) + view.tiltX * 0.16;
  // Close enough that the land reaches past every edge of the window, whatever its shape.
  const start = Math.min(1.25, (1.9 * h) / w);
  const distance = mix(start, wide() ? 1.02 : 1.2, p);
  return multiply(perspective(0.85, w / h), orbit(pitch, spin, distance, [mix(0, wide() ? 0.12 : 0.42, p), 0.1, mix(0, -0.16, p)]));
}

/** Loads the land and returns the function that draws one frame. */
function build(gl: WebGL2RenderingContext, section: HTMLElement, canvas: HTMLCanvasElement, image: HTMLImageElement): () => void {
  const land = program(gl, LAND_VERTEX, LAND_FRAGMENT);
  const path = program(gl, TRACK_VERTEX, TRACK_FRAGMENT);
  const uniform = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name);
  const legend = one('.legend', section);

  upload(gl, image);
  const { corners, faces } = sheet();
  const ground = attach(gl, land, corners, 2);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  const { points, drops } = track();
  const dots = attach(gl, path, points, 4);
  const stems = attach(gl, path, drops, 4);
  gl.enable(gl.DEPTH_TEST);

  return () => {
    const density = Math.min(devicePixelRatio || 1, view.moving ? 1.25 : 2);
    const w = Math.round(canvas.clientWidth * density);
    const h = Math.round(canvas.clientHeight * density);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const moves = pinned(section);
    const p = moves ? ease(clamp(through(section) * 1.1)) : 0.6;
    // Where nothing moves, the whole flight shows at once.
    const shown = !moves ? 1 : wide() ? span(p, 0.2, 0.85) : span(p, 0.5, 0.95);
    legend.style.opacity = String(span(shown, 0.4, 0.7));
    const camera = cameraAt(p, w, h);
    const ink = palette();
    const paper = rgb(ink.paper);

    gl.viewport(0, 0, w, h);
    gl.clearColor(...paper, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(land);
    gl.uniformMatrix4fv(uniform(land, 'camera'), false, camera);
    gl.uniform1f(uniform(land, 'lift'), mix(0.12, 0.3, p));
    gl.uniform1f(uniform(land, 'lines'), wide() ? 170 : 110);
    gl.uniform1f(uniform(land, 'lamp'), document.documentElement.dataset.lamp === 'on' ? 1 : 0);
    gl.uniform3f(uniform(land, 'paper'), ...paper);
    gl.uniform3f(uniform(land, 'ink'), ...rgb(ink.ink));
    gl.bindVertexArray(ground);
    gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);

    gl.useProgram(path);
    gl.uniformMatrix4fv(uniform(path, 'camera'), false, camera);
    gl.uniform1f(uniform(path, 'size'), 11 * density);
    gl.uniform1f(uniform(path, 'shown'), shown);
    gl.uniform3f(uniform(path, 'good'), ...rgb(ink.teal));
    gl.uniform3f(uniform(path, 'wrong'), ...rgb(ink.madder));
    gl.uniform1f(uniform(path, 'round'), 0);
    gl.bindVertexArray(stems);
    gl.drawArrays(gl.LINES, 0, drops.length / 4);
    gl.uniform1f(uniform(path, 'round'), 1);
    gl.bindVertexArray(dots);
    gl.drawArrays(gl.POINTS, 0, points.length / 4);
    section.classList.add('is-live');
  };
}

export function initTerrain(): void {
  const section = one('[data-terrain]');
  const canvas = one<HTMLCanvasElement>('canvas', section);
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  // Without WebGL the printed land stays and scrolls like the rest.
  if (!gl) {
    section.dataset.failed = '';
    return;
  }
  let draw: (() => void) | undefined;
  onFrame(section, () => draw?.());
  onMouse(section, () => draw?.());

  load('/terrain.webp')
    .then((image) => {
      const begin = () => {
        draw = build(gl, section, canvas, image);
        repaint();
      };
      // A phone can take the graphics context back while the page is in the background.
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        draw = undefined;
        section.classList.remove('is-live');
      });
      canvas.addEventListener('webglcontextrestored', begin);
      begin();
    })
    .catch((error: unknown) => {
      section.dataset.failed = '';
      repaint();
      console.error('Terrain could not be drawn', error);
    });
}
