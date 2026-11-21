import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Atmosphere } from './parts';

// Smooth, shader-driven planets: no textures to download, sharp at any zoom.

export const NOISE_GLSL = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p, int oct){ float a=0.5, s=0.0; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*snoise(p); p*=2.02; a*=0.5; } return s; }
`;

const VERT = `
varying vec3 vObj; varying vec3 vNw; varying vec3 vView;
void main(){
  vObj = normalize(position);
  vNw = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position,1.0);
  vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const EARTH_FRAG = `
uniform vec3 uSun; uniform float uSpin;
varying vec3 vObj; varying vec3 vNw; varying vec3 vView;
${NOISE_GLSL}
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
void main(){
  vec3 p = rotY(vObj, uSpin);
  float lat = abs(p.y);
  float h = fbm(p*1.4 + vec3(3.1,1.7,0.4), 7) - 0.12;
  float land = smoothstep(0.0, 0.025, h);
  float moist = fbm(p*2.4 + 11.0, 4)*0.5 + 0.5;
  // Ocean: deep to shallow by depth
  vec3 deep = vec3(0.008,0.035,0.11), shallow = vec3(0.03,0.16,0.30);
  vec3 ocean = mix(deep, shallow, smoothstep(-0.12, 0.0, h));
  // Land: desert / grass / forest / rock by moisture, latitude and height
  vec3 desert = vec3(0.70,0.56,0.36), grass = vec3(0.26,0.40,0.15), forest = vec3(0.10,0.24,0.09), rock = vec3(0.40,0.36,0.31);
  vec3 ground = mix(desert, grass, smoothstep(0.35, 0.6, moist + lat*0.4));
  ground = mix(ground, forest, smoothstep(0.6, 0.85, moist) * (1.0 - smoothstep(0.55, 0.8, lat)));
  ground = mix(ground, rock, smoothstep(0.25, 0.45, h));
  ground *= 0.85 + 0.3*fbm(p*18.0, 3);
  vec3 col = mix(ocean, ground, land);
  float ice = smoothstep(0.88, 0.94, lat + fbm(p*5.0,3)*0.05);
  col = mix(col, vec3(0.72,0.76,0.80), ice);

  vec3 N = normalize(vNw);
  float ndl = dot(N, uSun);
  float day = smoothstep(-0.08, 0.25, ndl);
  vec3 lit = col * (0.03 + 1.15*max(ndl,0.0));
  // Sun glint on water
  vec3 H = normalize(uSun + vView);
  float spec = pow(max(dot(N,H),0.0), 140.0) * (1.0-land) * (1.0-ice) * 0.6;
  lit += vec3(1.0,0.9,0.75) * spec * day;
  // City lights on the night side
  float city = smoothstep(0.78, 0.95, fbm(p*55.0, 3)*0.5+0.5) * smoothstep(0.03, 0.1, h) * (1.0-ice) * (1.0 - smoothstep(0.65,0.8,lat));
  lit += vec3(1.0,0.62,0.25) * city * (1.0-day) * 0.6;
  // Warm band at the day/night line
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
}`;

const CLOUD_FRAG = `
uniform vec3 uSun; uniform float uSpin;
varying vec3 vObj; varying vec3 vNw; varying vec3 vView;
${NOISE_GLSL}
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
void main(){
  vec3 p = rotY(vObj, uSpin);
  vec3 q = p*2.2 + vec3(fbm(p*1.5,3), fbm(p*1.5+7.0,3), 0.0)*0.6;
  float c = smoothstep(0.12, 0.55, fbm(q*vec3(1.0,2.2,1.0), 6));
  float ndl = dot(normalize(vNw), uSun);
  float light = 0.04 + 1.1*max(ndl, 0.0);
  gl_FragColor = vec4(vec3(0.82)*light, c*0.8);
  #include <colorspace_fragment>
}`;

const ROCK_FRAG = `
uniform vec3 uSun; uniform float uSpin; uniform vec3 uA; uniform vec3 uB;
varying vec3 vObj; varying vec3 vNw; varying vec3 vView;
${NOISE_GLSL}
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
float craters(vec3 p){ float c=0.0; for(int i=0;i<3;i++){ vec3 q=p*(3.0+float(i)*4.0); float n=snoise(q); c+=smoothstep(0.55,0.75,n)*(0.6/float(i+1)); } return c; }
void main(){
  vec3 p = rotY(vObj, uSpin);
  float base = fbm(p*2.0, 5)*0.5+0.5;
  float maria = smoothstep(0.5, 0.62, fbm(p*1.2+4.0, 4)*0.5+0.5);
  vec3 col = mix(uA, uB, base);
  col = mix(col, uA*0.55, maria);
  float cr = craters(p);
  col *= 1.0 - cr*0.35;
  // Bump: tilt the normal by the noise gradient (cheap finite difference)
  vec3 N = normalize(vNw);
  float e = 0.01;
  float hx = fbm((p+vec3(e,0,0))*6.0,3) - fbm((p-vec3(e,0,0))*6.0,3);
  float hy = fbm((p+vec3(0,e,0))*6.0,3) - fbm((p-vec3(0,e,0))*6.0,3);
  N = normalize(N + vec3(hx, hy, 0.0)*0.6);
  float ndl = max(dot(N, uSun), 0.0);
  gl_FragColor = vec4(col*(0.015 + 1.2*ndl), 1.0);
  #include <colorspace_fragment>
}`;

const useShader = (frag: string, extra: Record<string, THREE.IUniform> = {}, transparent = false) =>
  useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSun: { value: new THREE.Vector3(1, 0.2, 0.3).normalize() }, uSpin: { value: 0 }, ...extra },
        vertexShader: VERT,
        fragmentShader: frag,
        transparent,
        depthWrite: !transparent,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [frag, transparent],
  );

type SunDir = [number, number, number];

export const RealEarth: React.FC<{ radius: number; spin: number; sunDir: SunDir; clouds?: boolean }> = ({
  radius, spin, sunDir, clouds = true,
}) => {
  const ground = useShader(EARTH_FRAG);
  const cloud = useShader(CLOUD_FRAG, {}, true);
  const sun = new THREE.Vector3(...sunDir).normalize();
  ground.uniforms.uSun.value.copy(sun);
  ground.uniforms.uSpin.value = spin;
  cloud.uniforms.uSun.value.copy(sun);
  cloud.uniforms.uSpin.value = spin * 1.25 + 0.4;
  return (
    <group rotation={[0.41, 0, 0]}>
      <mesh material={ground}>
        <sphereGeometry args={[radius, 192, 128]} />
      </mesh>
      {clouds && (
        <mesh material={cloud}>
          <sphereGeometry args={[radius * 1.012, 192, 128]} />
        </mesh>
      )}
      <Atmosphere radius={radius * 1.06} color="#5aa9ff" power={2.6} strength={1.25} />
    </group>
  );
};

export const RockPlanet: React.FC<{ radius: number; spin: number; sunDir: SunDir; a?: string; b?: string }> = ({
  radius, spin, sunDir, a = '#6f6a66', b = '#b9b4ad',
}) => {
  const mat = useShader(ROCK_FRAG, { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } });
  mat.uniforms.uA.value.set(a);
  mat.uniforms.uB.value.set(b);
  mat.uniforms.uSun.value.set(...sunDir).normalize();
  mat.uniforms.uSpin.value = spin;
  return (
    <mesh material={mat}>
      <sphereGeometry args={[radius, 160, 112]} />
    </mesh>
  );
};
