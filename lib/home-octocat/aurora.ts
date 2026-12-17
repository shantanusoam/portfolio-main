// A half-resolution sky under the sharp 2D playfield. No DOM overlay or second loop.
export const skyVertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(2.0*p-1.0,0.0,1.0);
}`;

export const skyFragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform vec4 uSky;  // time, aspect, eclipse, height
uniform vec3 uPulse; // world-space event projected to UV and age

float hash(float n) {
  n = fract(n * 0.1031);
  n *= n + 33.33;
  return fract(n * (n+n));
}
float noise(float x) {
  float f=fract(x);
  return mix(hash(floor(x)),hash(floor(x)+1.0),f*f*(3.0-2.0*f));
}
// The lower edge of each curtain folds back on itself. Light diffuses
// farther up a column than down it, leaving fine striations at the rim.
vec3 veil(vec2 p, float t, float layer, vec3 low, vec3 high) {
  float x=p.x+0.08*sin(p.y*4.0+t*.32+layer)+0.12*(p.y-.5)*(p.x-.3);
  float w=x*3.1+.16*t+layer*3.8;
  float bend=.115*sin(w)+.056*sin(2.6*w-t*.28)+.019*sin(5.4*w+t*.12);
  float u=x+.115*sin(4.8*x+.37*t+layer*2.0)+.012*sin(17.0*x+.2*t);
  float f=noise(13.0*u+.26*t);
  float fine=noise(93.0*u-.19*t);
  float v=p.y-(.51+.19*layer+bend+.034*f);
  float haze=exp(-6.5*abs(v));
  float strands=(.26+.50*f+.24*fine)*(.86+.14*noise(265.0*u));
  float envelope=exp(-max(v,0.0)*(7.7+4.0*f))*smoothstep(-.042,.02,v);
  float beam=(.20+.80*noise(4.1*u+.18*t+layer))*(.80+.20*sin(w*2.0));
  vec3 col=mix(low,high,smoothstep(-.045,.19,v+.052*f));
  return col*beam*(haze*.24+strands*envelope*1.52+exp(-abs(v)*92.0)*.19);
}
void main(){
  float t=uSky.x;
  float dusk=uSky.z;
  vec2 p=vec2((uv.x-.5)*uSky.y,uv.y);
  float horizon=1.0-smoothstep(.03,.88,uv.y);
  vec3 c=mix(vec3(.024,.046,.136),vec3(.109,.278,.410),horizon);
  c+=mix(vec3(.11,.18,.19),vec3(.43,.11,.045),dusk)*exp(-abs(uv.y-.24)*7.4);
  c+=vec3(.059,.024,.110)*(.5+.5*sin(4.0*p.x+4.0*p.y+t*.14));
  vec3 a=mix(vec3(.072,.97,.73),vec3(1.0,.46,.12),dusk);
  vec3 b=mix(vec3(.23,.35,.98),vec3(.94,.096,.48),dusk);
  vec3 v=veil(p,t,0.0,a,b)+.69*veil(p,t,1.0,b,a);
  c+=v*(.74+.18*sin(uSky.w*2.0))*(.56+.44*smoothstep(.015,.54,abs(p.x)));
  float d=length((uv-uPulse.xy)*vec2(uSky.y,1.));
  float wave=abs(d-uPulse.z*.51);
  c+=a*(.125*exp(-56.*wave)+.18*exp(-6.*d))*max(0.,1.-uPulse.z);
  c*=1.-.30*dot(uv-.5,uv-.5);
  c+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5)*.009;
  frag=vec4(c,1.);
}`;

export class Aurora {
  private canvas?: HTMLCanvasElement;
  private gl?: WebGL2RenderingContext;
  private program?: WebGLProgram;
  private sky: WebGLUniformLocation | null = null;
  private pulse: WebGLUniformLocation | null = null;
  private failed = false;
  private last = -1;
  private pixels = 360000;
  private slow = 0;
  private lastFrame = 0;

  private init() {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      alpha: false, depth: false, stencil: false, antialias: false,
      powerPreference: "low-power", preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error("Sky needs WebGL 2");
    this.gl = gl;
    this.canvas = canvas;
    const program = gl.createProgram();
    if (!program) throw new Error("Sky program unavailable");
    this.program = program;
    for (const source of [skyVertex, skyFragment]) {
      const shader = gl.createShader(source === skyVertex ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
      if (!shader) throw new Error("Sky shader unavailable");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Sky shader link failed");
    gl.useProgram(program);
    this.sky = gl.getUniformLocation(program, "uSky");
    this.pulse = gl.getUniformLocation(program, "uPulse");
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number, time: number,
       eclipse: number, altitude: number, x: number, y: number, age: number) {
    if (this.failed || width <= 0 || height <= 0) return false;
    try {
      if (!this.gl) this.init();
      const gl = this.gl!, canvas = this.canvas!;
      if (gl.isContextLost()) {
        this.failed = true;
        return false;
      }
      const frameTime = time - this.lastFrame;
      this.lastFrame = time;
      if (frameTime > 0) {
        this.slow = frameTime > .042 ? this.slow + 1 : Math.max(0, this.slow - 1);
        if (this.slow >= 24) {
          this.slow = 0;
          if (this.pixels <= 100000) {
            this.destroy();
            return false;
          }
          this.pixels = 100000;
        }
      }
      const scale = Math.min(.8, Math.sqrt(this.pixels / (width * height)));
      const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        this.last = -1;
      }
      if (time - this.last >= 1 / 30 - .0001 || time < this.last) {
        gl.uniform4f(this.sky, time, width / height, eclipse, altitude);
        gl.uniform3f(this.pulse, x / width, 1 - y / height, age);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.last = time;
      }
      ctx.drawImage(canvas, 0, 0, width, height);
      return true;
    } catch {
      this.destroy();
      return false;
    }
  }

  destroy() {
    this.failed = true;
    if (this.program) this.gl?.deleteProgram(this.program);
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.gl = this.canvas = this.program = undefined;
  }
}
