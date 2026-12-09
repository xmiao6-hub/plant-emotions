/* =========================================================================
   plant3d.js — 由正面图像建模的 3D 植物（WebGL，无外部依赖）
   建模方式：
   1 去背景的植物图像作为贴图，划分为网格；
   2 每个网格点按「视频视差推算的深度图」前后位移，得到有起伏的叶面；
   3 这张起伏的叶面放在三个相交 60° 的竖直面上（植物十字面片），
     任意角度都能看到完整的植物体积，可 360° 旋转。
   ========================================================================= */
(function () {
  'use strict';
  const VS = `
    attribute vec3 aPos; attribute vec2 aUV;
    uniform mat4 uMVP; uniform float uT; uniform float uSway;
    varying vec2 vUV; varying float vH;
    void main() {
      vec3 p = aPos;
      float k = (p.y + 0.5); k = k * k;
      p.x += sin(uT * 0.9 + p.y * 7.0) * uSway * k;
      p.z += cos(uT * 0.7 + p.y * 5.0) * uSway * 0.6 * k;
      vUV = aUV; vH = p.y;
      gl_Position = uMVP * vec4(p, 1.0);
    }`;
  const FS = `
    precision mediump float;
    uniform sampler2D uTex; uniform vec3 uDark; uniform vec3 uLight; uniform float uColor;
    varying vec2 vUV; varying float vH;
    void main() {
      vec4 c = texture2D(uTex, vUV);
      if (c.a < 0.5) discard;
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      float k = smoothstep(0.08, 0.95, l); k = pow(k, 1.7);
      vec3 tone = mix(uDark, uLight, k);
      gl_FragColor = vec4(mix(tone, c.rgb, uColor), 1.0);
    }`;

  function mat4mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }
  function rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function trans(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }

  class Plant3D {
    constructor(img, depthImg, opt = {}) {
      this.ok = false;
      const cv = document.createElement('canvas'); cv.width = cv.height = 4;
      const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
      if (!gl) return;
      this.cv = cv; this.gl = gl; this.opt = opt;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      this.pr = pr;
      const w = img.naturalWidth, h = img.naturalHeight, aspect = w / h;
      const rd = (im) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
      const px = rd(img), dp = depthImg ? rd(depthImg) : null;
      const A = (u, v) => px[((Math.min(h - 1, (v * h) | 0)) * w + Math.min(w - 1, (u * w) | 0)) * 4 + 3];
      const D = (u, v) => dp ? dp[((Math.min(h - 1, (v * h) | 0)) * w + Math.min(w - 1, (u * w) | 0)) * 4] / 255 : 0.5;
      const GX = opt.grid || 120, GY = Math.round(GX / aspect), dS = opt.depthScale || 0.42;
      const planes = opt.planes || [0, Math.PI / 3, 2 * Math.PI / 3];
      const pos = [], uv = [], idx = [];
      planes.forEach((ang, pi) => {
        const base = pos.length / 3, ca = Math.cos(ang), sa = Math.sin(ang), flip = pi % 2 === 1;
        for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) {
          const u = i / GX, v = j / GY, uu = flip ? 1 - u : u;
          const X = (u - 0.5) * aspect, Y = 0.5 - v, Z = (D(uu, v) - 0.5) * dS * (pi === 0 ? 1 : 0.7);
          pos.push(X * ca + Z * sa, Y, -X * sa + Z * ca); uv.push(uu, v);
        }
        for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
          const u0 = i / GX, v0 = j / GY, u1 = (i + 1) / GX, v1 = (j + 1) / GY;
          const uu0 = flip ? 1 - u1 : u0, uu1 = flip ? 1 - u0 : u1;
          const al = [A(uu0, v0), A(uu1, v0), A(uu0, v1), A(uu1, v1), A((uu0 + uu1) / 2, (v0 + v1) / 2)];
          if (al.filter((x) => x > 100).length < 2) continue;                       // 只保留植物所在的格子
          const dz = [D(uu0, v0), D(uu1, v0), D(uu0, v1), D(uu1, v1)];
          if (Math.max(...dz) - Math.min(...dz) > 0.14) continue;                    // 叶与叶之间深度跳变处断开，避免拉伸
          const a = base + j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      });
      this.n = idx.length;
      const buf = (data, type = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
      this.bPos = buf(new Float32Array(pos)); this.bUV = buf(new Float32Array(uv));
      this.ext = gl.getExtension('OES_element_index_uint');
      this.bIdx = buf(this.ext ? new Uint32Array(idx) : new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.tex = tex; this.aspect = aspect; this.dS = dS; this.D = D;
      this.ok = true;
    }
    matrix(vw, vh, yaw, pitch) {
      const P = persp(0.62, vw / vh, 0.1, 20);
      const V = mat4mul(trans(0, 0, -2.0), mat4mul(rotX(pitch), rotY(yaw)));
      return mat4mul(P, V);
    }
    project(u, v, vw, vh, yaw, pitch) {
      const M = this.matrix(vw, vh, yaw, pitch);
      const X = (u - 0.5) * this.aspect, Y = 0.5 - v, Z = (this.D(u, v) - 0.5) * this.dS;
      const x = M[0] * X + M[4] * Y + M[8] * Z + M[12], y = M[1] * X + M[5] * Y + M[9] * Z + M[13], w = M[3] * X + M[7] * Y + M[11] * Z + M[15];
      return { x: (x / w * 0.5 + 0.5) * vw, y: (1 - (y / w * 0.5 + 0.5)) * vh };
    }
    render(vw, vh, dpr, yaw, pitch, t, sway, dark, light, color) {
      const gl = this.gl, W = Math.round(vw * dpr), H = Math.round(vh * dpr);
      if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.useProgram(this.pr);
      const loc = (n) => gl.getAttribLocation(this.pr, n), u = (n) => gl.getUniformLocation(this.pr, n);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bPos); gl.enableVertexAttribArray(loc('aPos')); gl.vertexAttribPointer(loc('aPos'), 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bUV); gl.enableVertexAttribArray(loc('aUV')); gl.vertexAttribPointer(loc('aUV'), 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bIdx);
      gl.uniformMatrix4fv(u('uMVP'), false, this.matrix(vw, vh, yaw, pitch));
      gl.uniform1f(u('uT'), t); gl.uniform1f(u('uSway'), sway);
      gl.uniform3fv(u('uDark'), dark); gl.uniform3fv(u('uLight'), light); gl.uniform1f(u('uColor'), color);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u('uTex'), 0);
      gl.drawElements(gl.TRIANGLES, this.n, this.ext ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
      return this.cv;
    }
  }
  window.Plant3D = Plant3D;
})();
