import {
  DepthTexture,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Reuse the depth of the colour pass. This gives the narrow metal frames,
// tile edges and wall fixtures contact shade without duplicating their geometry.
export function contactShading(renderer: WebGLRenderer) {
  const size = new Vector2();
  const target = new WebGLRenderTarget(1, 1, {
    depthTexture: new DepthTexture(1, 1),
    colorSpace: SRGBColorSpace,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const planes = new Vector2();
  const halfView = new Vector2();
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      frame: { value: target.texture },
      depths: { value: target.depthTexture },
      pixelSize: { value: new Vector2() },
      planes: { value: planes },
      halfView: { value: halfView },
    },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D frame, depths;
      uniform vec2 pixelSize, planes, halfView;
      vec3 pointAt(vec2 uv) {
        float d = texture2D(depths,uv).x;
        float z = planes.x*planes.y/(planes.y - d*(planes.y-planes.x));
        return vec3((2.*uv - 1.)*halfView,-1.) * z;
      }
      void main() {
        vec3 p = pointAt(coord);
        vec3 dx = dFdx(p), dy = dFdy(p);
        vec3 n = normalize(cross(dx,dy));
        float noise=fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float angle = noise*6.283185;
        vec2 dir = vec2(cos(angle),sin(angle));
        float radius = min(54., .155 / (-p.z * halfView.y * pixelSize.y));
        float blocked = 0.;
        // The spiral is denser close to the contact point. Ignore foreground
        // edges more than 34 cm away from the actual surface in view space.
        for(int i=0;i<16;i++) {
          float t=(float(i)+.5)/16.;
          vec2 sampleUv = coord + dir * pixelSize * (1.25+radius*t*t);
          vec3 v = pointAt(sampleUv)-p;
          float r2 = dot(v,v);
          float cosine = (dot(n,v)-.004)*inversesqrt(max(.000001,r2));
          blocked += max(0.,cosine-.045)*(1.-smoothstep(.001,.1156,r2));
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
        vec3 rgb = texture2D(frame,coord).rgb;
        float edge = length(coord-.5);
        float contact = 1.-min(.48,blocked*.092);
        // Gentle lens falloff. Preserve the white point of luminaires.
        rgb *= mix(contact,1.,smoothstep(.78,1.,min(rgb.r,min(rgb.g,rgb.b))));
        rgb *= 1.045 - .26*edge*edge;
        gl_FragColor = vec4(rgb,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const quad = new FullScreenQuad(material);
  return {
    render(scene: Scene, camera: PerspectiveCamera) {
      renderer.getDrawingBufferSize(size);
      // Keep the direct path on very large displays and devices without MSAA.
      if (!target.samples || size.x * size.y > 3200000) {
        renderer.render(scene, camera);
        return;
      }
      target.setSize(size.x, size.y);
      material.uniforms.pixelSize.value.set(1 / size.x, 1 / size.y);
      planes.set(camera.near, camera.far);
      const projection = camera.projectionMatrix.elements;
      halfView.set(1 / projection[0], 1 / projection[5]);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.dispose();
    },
  };
}
