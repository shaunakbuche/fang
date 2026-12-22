import{M as F,af as Me,B as j,aB as J,aC as z,aD as K,s as S,aE as H,aF as W,aG as we,aH as be,E as B,V as R,A as ee,e as Ce,aI as Te,aq as Se,aJ as _e,aK as ze,aL as ye,aM as Pe,aw as pe,aN as Ae,aO as Fe,W as Re,S as te,a as Ee,aP as De,P as Be,h as E,f as q,c as Ue,m as Ne,g as Ie,aA as D,a8 as G,a3 as Le,av as ke,D as Oe,ay as Ge,K as He,H as We,o as se,a5 as Ve}from"./three.module-hegLo-77.js";const me={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};class N{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}const Qe=new Me(-1,1,1,-1,0,1);class Xe extends j{constructor(){super(),this.setAttribute("position",new J([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new J([0,2,0,0,2,0],2))}}const je=new Xe;class ie{constructor(e){this._mesh=new F(je,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Qe)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}}class Ke extends N{constructor(e,t){super(),this.textureID=t!==void 0?t:"tDiffuse",e instanceof z?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=K.clone(e.uniforms),this.material=new z({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new ie(this.material)}render(e,t,i){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=i.texture),this.fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}}class ue extends N{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,i){const o=e.getContext(),a=e.state;a.buffers.color.setMask(!1),a.buffers.depth.setMask(!1),a.buffers.color.setLocked(!0),a.buffers.depth.setLocked(!0);let f,u;this.inverse?(f=0,u=1):(f=1,u=0),a.buffers.stencil.setTest(!0),a.buffers.stencil.setOp(o.REPLACE,o.REPLACE,o.REPLACE),a.buffers.stencil.setFunc(o.ALWAYS,f,4294967295),a.buffers.stencil.setClear(u),a.buffers.stencil.setLocked(!0),e.setRenderTarget(i),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),a.buffers.color.setLocked(!1),a.buffers.depth.setLocked(!1),a.buffers.color.setMask(!0),a.buffers.depth.setMask(!0),a.buffers.stencil.setLocked(!1),a.buffers.stencil.setFunc(o.EQUAL,1,4294967295),a.buffers.stencil.setOp(o.KEEP,o.KEEP,o.KEEP),a.buffers.stencil.setLocked(!0)}}class Ye extends N{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}}class $e{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){const i=e.getSize(new S);this._width=i.width,this._height=i.height,t=new H(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:W}),t.texture.name="EffectComposer.rt1"}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new Ke(me),this.copyPass.material.blending=we,this.clock=new be}swapBuffers(){const e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){const t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());const t=this.renderer.getRenderTarget();let i=!1;for(let o=0,a=this.passes.length;o<a;o++){const f=this.passes[o];if(f.enabled!==!1){if(f.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(o),f.render(this.renderer,this.writeBuffer,this.readBuffer,e,i),f.needsSwap){if(i){const u=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(u.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(u.EQUAL,1,4294967295)}this.swapBuffers()}ue!==void 0&&(f instanceof ue?i=!0:f instanceof Ye&&(i=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){const t=this.renderer.getSize(new S);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;const i=this._width*this._pixelRatio,o=this._height*this._pixelRatio;this.renderTarget1.setSize(i,o),this.renderTarget2.setSize(i,o);for(let a=0;a<this.passes.length;a++)this.passes[a].setSize(i,o)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}class Ze extends N{constructor(e,t,i=null,o=null,a=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=i,this.clearColor=o,this.clearAlpha=a,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new B}render(e,t,i){const o=e.autoClear;e.autoClear=!1;let a,f;this.overrideMaterial!==null&&(f=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(a=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:i),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(a),this.overrideMaterial!==null&&(this.scene.overrideMaterial=f),e.autoClear=o}}const qe={uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new B(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};class U extends N{constructor(e,t,i,o){super(),this.strength=t!==void 0?t:1,this.radius=i,this.threshold=o,this.resolution=e!==void 0?new S(e.x,e.y):new S(256,256),this.clearColor=new B(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let a=Math.round(this.resolution.x/2),f=Math.round(this.resolution.y/2);this.renderTargetBright=new H(a,f,{type:W}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let r=0;r<this.nMips;r++){const h=new H(a,f,{type:W});h.texture.name="UnrealBloomPass.h"+r,h.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(h);const m=new H(a,f,{type:W});m.texture.name="UnrealBloomPass.v"+r,m.texture.generateMipmaps=!1,this.renderTargetsVertical.push(m),a=Math.round(a/2),f=Math.round(f/2)}const u=qe;this.highPassUniforms=K.clone(u.uniforms),this.highPassUniforms.luminosityThreshold.value=o,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new z({uniforms:this.highPassUniforms,vertexShader:u.vertexShader,fragmentShader:u.fragmentShader}),this.separableBlurMaterials=[];const n=[3,5,7,9,11];a=Math.round(this.resolution.x/2),f=Math.round(this.resolution.y/2);for(let r=0;r<this.nMips;r++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(n[r])),this.separableBlurMaterials[r].uniforms.invSize.value=new S(1/a,1/f),a=Math.round(a/2),f=Math.round(f/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;const g=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=g,this.bloomTintColors=[new R(1,1,1),new R(1,1,1),new R(1,1,1),new R(1,1,1),new R(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;const d=me;this.copyUniforms=K.clone(d.uniforms),this.blendMaterial=new z({uniforms:this.copyUniforms,vertexShader:d.vertexShader,fragmentShader:d.fragmentShader,blending:ee,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new B,this.oldClearAlpha=1,this.basic=new Ce,this.fsQuad=new ie(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,t){let i=Math.round(e/2),o=Math.round(t/2);this.renderTargetBright.setSize(i,o);for(let a=0;a<this.nMips;a++)this.renderTargetsHorizontal[a].setSize(i,o),this.renderTargetsVertical[a].setSize(i,o),this.separableBlurMaterials[a].uniforms.invSize.value=new S(1/i,1/o),i=Math.round(i/2),o=Math.round(o/2)}render(e,t,i,o,a){e.getClearColor(this._oldClearColor),this.oldClearAlpha=e.getClearAlpha();const f=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),a&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=i.texture,e.setRenderTarget(null),e.clear(),this.fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=i.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this.fsQuad.render(e);let u=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this.fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=u.texture,this.separableBlurMaterials[n].uniforms.direction.value=U.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[n]),e.clear(),this.fsQuad.render(e),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=U.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[n]),e.clear(),this.fsQuad.render(e),u=this.renderTargetsVertical[n];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this.fsQuad.render(e),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(i),this.fsQuad.render(e)),e.setClearColor(this._oldClearColor,this.oldClearAlpha),e.autoClear=f}getSeperableBlurMaterial(e){const t=[];for(let i=0;i<e;i++)t.push(.39894*Math.exp(-.5*i*i/(e*e))/e);return new z({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new S(.5,.5)},direction:{value:new S(.5,.5)},gaussianCoefficients:{value:t}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(e){return new z({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}}U.BlurDirectionX=new S(1,0);U.BlurDirectionY=new S(0,1);const Je={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`
	
		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};class et extends N{constructor(){super();const e=Je;this.uniforms=K.clone(e.uniforms),this.material=new Te({name:e.name,uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader}),this.fsQuad=new ie(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,i){this.uniforms.tDiffuse.value=i.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},Se.getTransfer(this._outputColorSpace)===_e&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===ze?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===ye?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Pe?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===pe?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Ae?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===Fe&&(this.material.defines.NEUTRAL_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}}const oe=w=>{let e=w>>>0;return()=>(e=e*1664525+1013904223>>>0,e/4294967296)},c={white:[1,.93,.82],led:[.88,.91,1],sodium:[1,.68,.36],warm:[1,.82,.58],blue:[.25,.45,1],green:[.2,1,.45],red:[1,.16,.1],yellow:[1,.82,.3],car:[1,.97,.9],tail:[1,.1,.06]},ce=new B("#2B2547"),tt=`
  attribute float size; attribute vec3 color; attribute float phase; attribute float flash;
  uniform float uScale; uniform float uTime; varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(1.0, -mv.z);
    float px = size * uScale / max(d, 150.0);
    float k = 1.0;
    if (flash > 0.5) k = 0.12 + 7.0 * step(fract(uTime * 2.0 - phase), 0.07);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.3 + phase * 40.0);
    float ext = exp(-d * 0.000033);
    vColor = color * k * mix(1.0, twinkle, smoothstep(3000.0, 12000.0, d)) * (0.18 + 0.82 * ext) * clamp(px / 1.6, 0.5, 1.0);
    gl_PointSize = clamp(px, 1.6, 22.0);
    gl_Position = projectionMatrix * mv;
  }`,de=`
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float halo = pow(max(0.0, 1.0 - r), 4.5);
    float core = smoothstep(0.30, 0.0, r);
    gl_FragColor = vec4(vColor * (halo * 0.3 + core * 1.8), 1.0);
  }`,st=`
  attribute vec3 dir; attribute float len; attribute float offs; attribute float speed; attribute vec3 color;
  uniform float uScale; uniform float uTime; varying vec3 vColor;
  void main() {
    vec3 p = position + dir * mod(offs + speed * uTime, len);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = max(1.0, -mv.z);
    float px = 1.4 * uScale / d;
    vColor = color * (0.2 + 0.8 * exp(-d * 0.00006)) * clamp(px / 1.6, 0.35, 1.0);
    gl_PointSize = clamp(px, 1.4, 20.0);
    gl_Position = projectionMatrix * mv;
  }`,it=`
  varying vec3 vDir; uniform vec3 uHaze; uniform vec2 uCity;
  void main() {
    vec3 nd = normalize(vDir);
    float h = nd.y;
    vec3 zen = vec3(0.008, 0.012, 0.035), mid = vec3(0.03, 0.04, 0.10);
    vec3 col = mix(uHaze * 1.1, mid, smoothstep(0.0, 0.12, h));
    col = mix(col, zen, smoothstep(0.12, 0.7, h));
    float toCity = max(dot(normalize(nd.xz), uCity), 0.0);                       // London sits on one horizon
    col += vec3(0.20, 0.105, 0.05) * exp(-max(h, 0.0) * 21.0) * (0.33 + 1.5 * toCity * toCity);
    gl_FragColor = vec4(col, 1.0);
  }`,ot=`
  varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform sampler2D uGlow; uniform vec3 uCam;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec2 p = vW.xz * 0.00042 + vec2(uTime * 0.004, 0.0);
    float d = fbm(p) * 0.75 + fbm(p * 3.1) * 0.25;
    float a = smoothstep(0.55, 0.78, d);
    vec3 glow = texture2D(uGlow, vUv).rgb;
    vec3 col = vec3(0.05, 0.05, 0.09) + glow * vec3(1.0, 0.62, 0.34) * 0.55;
    float dist = length(vW.xz - uCam.xz);
    float fade = exp(-dist * 0.00007);
    gl_FragColor = vec4(mix(vec3(0.17, 0.15, 0.28), col, fade), a * 0.8 * (0.25 + 0.75 * fade));
  }`;function at(){const t=document.createElement("canvas");t.width=1024,t.height=4096;const i=t.getContext("2d"),o=oe(11),a=4096/3300,f=r=>1024/2+r*1024/45,u=r=>4096-r*a;i.fillStyle="#26282C",i.fillRect(0,0,1024,4096);for(let r=0;r<16e3;r++){const h=31+o()*22;i.fillStyle=`rgba(${h},${h},${h+4},.45)`,i.fillRect(o()*1024,o()*4096,1+o()*2,1+o()*3)}for(const r of[150,3150]){const h=i.createLinearGradient(0,u(r-450),0,u(r+450));h.addColorStop(0,"rgba(10,10,12,0)"),h.addColorStop(.5,"rgba(10,10,12,.55)"),h.addColorStop(1,"rgba(10,10,12,0)"),i.fillStyle=h,i.fillRect(f(-9),u(r+450),f(9)-f(-9),u(r-450)-u(r+450))}for(const r of[330,2970])for(let h=0;h<420;h++){const m=(o()+o()-1)*7.5,b=r+(o()-.5)*560,_=18+o()*80;i.fillStyle=`rgba(9,9,11,${.08+o()*.13})`,i.fillRect(f(m),u(b+_),Math.max(2,1024/45*(.5+o()*.9)),Math.abs(u(b)-u(b+_)))}i.fillStyle="#D8D6CC",i.globalAlpha=.92;const n=(r,h,m,b)=>i.fillRect(f(Math.min(r,h)),u(Math.max(m,b)),Math.abs(f(h)-f(r)),Math.abs(u(m)-u(b)));n(-21.5,-20.6,0,3300),n(20.6,21.5,0,3300);for(const[r,h]of[[0,1],[3300,-1]]){for(let m=0;m<8;m++)for(const b of[-1,1])n(b*(3+m*2.3),b*(4.8+m*2.3),r+h*6,r+h*36);for(const m of[-1,1])n(m*8.5,m*14.5,r+h*400,r+h*455);for(const m of[150,300,550,700,850])for(const b of[-1,1])for(const _ of[0,1,2].slice(0,m<400?3:m<700?2:1))n(b*(6+_*2.6),b*(7.6+_*2.6),r+h*m,r+h*(m+22))}for(let r=70;r<3230;r+=50)n(-.45,.45,r,r+30);const g=(r,h,m)=>{i.save(),i.translate(1024/2,u(h)),m&&i.rotate(Math.PI),i.scale(1,2.8),i.font="900 64px Arial, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText(r,0,0),i.restore()};g("26L",70,!1),g("08R",3230,!0),i.globalAlpha=1;const d=new se(t);return d.colorSpace=te,d.anisotropy=16,d.wrapS=d.wrapT=Ve,d}function rt(w,e,t,i){const o=document.createElement("canvas");o.width=o.height=t;const a=o.getContext("2d");a.fillStyle="#000",a.fillRect(0,0,t,t);const f=(n,g)=>[(n/i+.5)*t,(g/i+.5)*t];a.globalCompositeOperation="lighter";for(const n of w){const[g,d]=f(n.x,n.z),r=n.r/i*t*1.5,h=a.createRadialGradient(g,d,0,g,d,r);h.addColorStop(0,`rgba(255,255,255,${.5*n.d})`),h.addColorStop(.5,`rgba(255,255,255,${.18*n.d})`),h.addColorStop(1,"rgba(255,255,255,0)"),a.fillStyle=h,a.fillRect(g-r,d-r,r*2,r*2)}a.lineCap="round";for(const n of e)if(n.lit){const[g,d]=f(n.x,n.z),[r,h]=f(n.x+n.dx*n.len,n.z+n.dz*n.len);a.strokeStyle="rgba(255,255,255,.14)",a.lineWidth=Math.max(1,140/i*t),a.beginPath(),a.moveTo(g,d),a.lineTo(r,h),a.stroke()}return new se(o)}function lt(){const w=document.createElement("canvas");w.width=256,w.height=64;const e=w.getContext("2d"),t=oe(5);e.fillStyle="#0A0B10",e.fillRect(0,0,256,64);for(let o=6;o<60;o+=10)for(let a=4;a<252;a+=7)if(t()<.4){const f=t();e.fillStyle=f<.7?`rgba(255,214,150,${.6+t()*.4})`:`rgba(200,225,255,${.6+t()*.4})`,e.fillRect(a,o,4,5)}const i=new se(w);return i.colorSpace=te,i}class ht{constructor(e){const t=this.renderer=new Re({canvas:e,antialias:!1,powerPreference:"high-performance"});t.toneMapping=pe,t.toneMappingExposure=1,t.outputColorSpace=te,this.scene=new Ee,this.scene.fog=new De(ce,62e-6),this.camera=new Be(50,1,1,7e4),this.camera.rotation.order="YXZ",this.uniforms={uScale:{value:600},uTime:{value:0}},this.build();const i=new H(4,4,{type:W,samples:2});this.composer=new $e(t,i),this.composer.addPass(new Ze(this.scene,this.camera)),this.bloom=new U(new S(256,256),.6,.42,.62),this.composer.addPass(this.bloom),this.composer.addPass(new et)}points(e,t){const i=e.length,o=new Float32Array(i*3),a=new Float32Array(i*3),f=new Float32Array(i),u=new Float32Array(i),n=new Float32Array(i);e.forEach(([h,m,b,_,I,V=0,L=0],y)=>{o.set([h,m,b],y*3),a.set(_,y*3),f[y]=I,u[y]=V,n[y]=L});const g=new j;g.setAttribute("position",new E(o,3)),g.setAttribute("color",new E(a,3)),g.setAttribute("size",new E(f,1)),g.setAttribute("phase",new E(u,1)),g.setAttribute("flash",new E(n,1));const d=new z({uniforms:this.uniforms,vertexShader:tt,fragmentShader:de,blending:ee,depthWrite:!1,transparent:!0,...t}),r=new q(g,d);return r.frustumCulled=!1,this.scene.add(r),r}build(){const e=this.scene,t=oe(2020),i=[],o=(s,l,p,v,x,C,M)=>i.push([s,l,p,v,x,C,M]),a=new F(new Ue(6e4,32,16),new z({side:Ne,depthWrite:!1,fog:!1,uniforms:{uHaze:{value:ce},uCity:{value:new S(3e4,9e3).normalize()}},vertexShader:"varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }",fragmentShader:it}));a.renderOrder=-10,e.add(a),this.sky=a;const f=[];for(let s=0;s<900;s++){const l=t()*6.283,p=Math.asin(.06+t()*.94);f.push(Math.cos(p)*Math.sin(l)*5e4,Math.sin(p)*5e4,-Math.cos(p)*Math.cos(l)*5e4)}const u=new j;u.setAttribute("position",new J(f,3)),this.stars=new q(u,new Ie({color:"#C9D4FF",size:1.3,sizeAttenuation:!1,fog:!1,transparent:!0,opacity:.75,depthWrite:!1})),this.stars.frustumCulled=!1,e.add(this.stars);const n=[{x:-4200,z:1500,r:3200,d:1},{x:2600,z:2200,r:1500,d:.85},{x:-1500,z:-9500,r:1600,d:.8},{x:6500,z:-6e3,r:1800,d:.8},{x:-9e3,z:7e3,r:2200,d:.9},{x:9e3,z:9e3,r:1700,d:.75},{x:-12e3,z:-6e3,r:2600,d:.9},{x:14e3,z:-1e3,r:2e3,d:.7}];for(let s=0;s<20;s++){let l,p;do l=(t()-.5)*52e3,p=(t()-.5)*52e3;while(Math.hypot(l,p+1600)<3500);n.push({x:l,z:p,r:250+t()*700,d:.5+t()*.4})}for(const s of n){const l=t()*Math.PI,p=90+t()*60,v=Math.cos(l),x=Math.sin(l);for(let M=-s.r;M<=s.r;M+=p)for(const A of[0,1])for(let T=-s.r;T<=s.r;T+=170){const X=A?T+85:M,k=A?M:T+85,$=Math.hypot(X,k)/s.r;if($>1||t()>(1-$*$)*1.25*s.d)continue;const xe=t()<.5?c.led:c.sodium;for(let O=T;O<T+170;O+=34){const le=Math.sin(O*.0016+s.x*.001+M*.011)*30+(t()-.5)*7,ne=A?O:M+le,he=A?M+le:O,fe=s.x+ne*v-he*x,Z=s.z+ne*x+he*v;Math.abs(fe)<800&&Z<900&&Z>-4100||o(fe,6,Z,xe,2.1,t())}}const C=Math.round(s.r*s.r/5200*s.d);for(let M=0;M<C;M++){const A=t()*6.283,T=Math.sqrt(t())*s.r,X=s.x+Math.cos(A)*T,k=s.z+Math.sin(A)*T;Math.abs(X)<800&&k<900&&k>-4100||o(X,3+t()*9,k,c.warm,.9+t()*.6,t())}}for(let s=0;s<90;s++){const l=(t()-.5)*56e3,p=(t()-.5)*56e3;Math.hypot(l,p+1600)<2500||o(l,4,p,c.warm,1.4,t())}const g=[{x:-3e4,z:1700,dx:1,dz:0,len:62e3,lit:!0},{x:6e3,z:4200,dx:-1,dz:0,len:3e4,lit:!0},{x:22e3,z:-1500,dx:-.6,dz:.8,len:26e3,lit:!1},{x:-8e3,z:-24e3,dx:.2,dz:1,len:48e3,lit:!0},{x:-26e3,z:5e3,dx:1,dz:-.1,len:5e4,lit:!1}];for(let s=0;s<8;s++){const l=t()*6.283;g.push({x:(t()-.5)*4e4,z:(t()-.5)*4e4,dx:Math.cos(l),dz:Math.sin(l),len:8e3+t()*16e3,lit:t()<.3})}const d={x:3e4,z:9e3,r:12e3},r=s=>1400*Math.sin(s/5200)+600*Math.sin(s/1700+2);for(let s=0;s<15e3;s++){const l=t()*6.283,p=Math.pow(t(),.62)*d.r,v=d.x+Math.cos(l)*p,x=d.z+Math.sin(l)*p*1.45;Math.abs(v-(d.x+r(x-d.z)))<420||o(v,5+t()*18,x,t()<.66?c.sodium:t()<.5?c.led:c.warm,1.5+t()*1.1,t())}for(let s=0;s<12;s++){const l=s/12*6.283+t()*.3,p=Math.cos(l),v=Math.sin(l);for(let x=800;x<d.r*(1.05+t()*.55);x+=55){const C=d.x+p*x,M=d.z+v*x*1.4;Math.abs(C-(d.x+r(M-d.z)))<380||o(C,9,M,c.sodium,2.3,t())}}for(let s=0;s<14;s++){const l=d.x+1200+t()*2600-1300,p=d.z+2200+(t()-.5)*2400;o(l,60+t()*190,p,c.red,1.9,t(),t()<.5?1:0)}n.push({x:d.x,z:d.z,r:13500,d:.62});for(const s of g){const l=Math.hypot(s.dx,s.dz);if(s.dx/=l,s.dz/=l,s.lit)for(let p=0;p<s.len;p+=40)for(const v of[-14,14]){const x=s.x+s.dx*p-s.dz*v,C=s.z+s.dz*p+s.dx*v;Math.abs(x)<900&&C<1e3&&C>-4200||o(x,10,C,c.sodium,2.6,t())}}this.roads=g,this.towns=n;for(let s=0;s>=-3300;s-=60)for(const l of[-23,23])o(l,.5,s,s<-2700?c.yellow:c.white,1.7,t());for(let s=-7.5;s>=-3300;s-=15)o(0,.2,s,s<-3e3||s<-2400&&Math.round(s/15)%2?c.red:c.white,1.05,t());for(let s=-60;s>=-900;s-=30)for(const l of[-15,-12,-9,9,12,15])o(l,.2,s,c.white,1.3,t()),o(l,.2,-3300-s,c.white,1.3,t());for(let s=-24;s<=24;s+=3)o(s,.4,1.5,c.green,1.9,t()),o(s,.4,-3301.5,c.red,1.8,t());let h=0;for(let s=30;s<=900;s+=30){for(let l=-6;l<=6;l+=3)o(l,1,s,c.white,1.9,t());o(0,1.6,s,c.white,2.7,1-h++/30,1)}for(let s=-30;s<=30;s+=3)o(s,1,300,c.white,1.9,t());this.papiAt=i.length;for(let s=0;s<4;s++)o(-40-s*9,.8,-320,c.white,2.5,0);for(let s=80;s>=-3350;s-=30)o(182,.2,s,c.green,1,t()),o(168,.3,s,c.blue,1.15,t()),o(196,.3,s,c.blue,1.15,t());for(const s of[-250,-900,-1600,-2300,-3100])for(let l=30;l<=175;l+=15)o(l,.2,s,c.green,1.2,t());for(let s=0;s<70;s++)o(320+t()*620,22,-450-t()*2150,c.warm,4.5,t());for(let s=0;s<500;s++)o(300+t()*700,1+t()*6,-400-t()*2250,t()<.5?c.warm:c.led,1.5,t());this.lights=this.points(i);const m=92e3,b=rt(n,g,1024,m),_=new F(new D(m,m),new G({color:"#0C0E12",roughness:1,emissive:new B("#FFA866"),emissiveMap:b,emissiveIntensity:.2}));_.rotation.x=-Math.PI/2,e.add(_);const I=new F(new D(45,3300),new G({map:at(),roughness:.82,metalness:0}));I.rotation.x=-Math.PI/2,I.position.set(0,.05,-1650),e.add(I);const V=new G({color:"#202227",roughness:.9}),L=new F(new D(23,3450),V);L.rotation.x=-Math.PI/2,L.position.set(182,.04,-1640),e.add(L);for(const s of[-250,-900,-1600,-2300,-3100]){const l=new F(new D(160,23),V);l.rotation.x=-Math.PI/2,l.position.set(102,.04,s),e.add(l)}const y=new F(new D(720,2300),new G({color:"#2C2E33",roughness:.85,emissive:"#FFE2B0",emissiveIntensity:.1}));y.rotation.x=-Math.PI/2,y.position.set(650,.03,-1525),e.add(y);const ge=lt();for(const[s,l,p,v,x]of[[880,-900,120,420,22],[900,-2e3,140,520,26],[760,-2800,90,200,14]]){const C=ge.clone();C.needsUpdate=!0,C.wrapS=Le,C.repeat.set(v/120,1);const M=new F(new ke(p,x,v),new G({color:"#0E1015",roughness:.7,emissive:"#FFFFFF",emissiveMap:C,emissiveIntensity:.7}));M.position.set(s,x/2,l),e.add(M)}const Q=new F(new D(m,m),new z({transparent:!0,depthWrite:!1,side:Oe,uniforms:{uTime:this.uniforms.uTime,uGlow:{value:b},uCam:{value:new R}},vertexShader:"varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",fragmentShader:ot}));Q.rotation.x=-Math.PI/2,Q.position.y=1050,e.add(Q),this.clouds=Q;const Y=[];for(const s of g){const l=Math.round(s.len/260);for(let p=0;p<l;p++){const v=p%2?1:-1,x=v*4;Y.push([s.x-s.dz*x+(v<0?s.dx*s.len:0),s.z+s.dx*x+(v<0?s.dz*s.len:0),s.dx*v,s.dz*v,s.len,t()*s.len,22+t()*10,v>0?c.car:c.tail])}}const P=new j,ve=Y.length,ae=(s,l)=>new E(new Float32Array(ve*l),l);["position","dir","color"].forEach(s=>P.setAttribute(s,ae(s,3))),["len","offs","speed"].forEach(s=>P.setAttribute(s,ae(s,1))),Y.forEach(([s,l,p,v,x,C,M,A],T)=>{P.attributes.position.setXYZ(T,s,1.5,l),P.attributes.dir.setXYZ(T,p,0,v),P.attributes.color.setXYZ(T,...A),P.attributes.len.setX(T,x),P.attributes.offs.setX(T,C),P.attributes.speed.setX(T,M)}),this.cars=new q(P,new z({uniforms:this.uniforms,vertexShader:st,fragmentShader:de,blending:ee,depthWrite:!1,transparent:!0})),this.cars.frustumCulled=!1,e.add(this.cars),e.add(new Ge("#3A4A7A","#05060A",.12));const re=new He("#9FB0FF",.15);re.position.set(-3e3,6e3,2e3),e.add(re),this.land=[-1.6,1.6].map(s=>{const l=new We("#FFF4E0",0,900,.3,.65,2);return l.userData.off=s,e.add(l,l.target),l})}resize(e,t){const i=Math.min(window.devicePixelRatio||1,1,1600/Math.max(e,1));this.renderer.setPixelRatio(i),this.renderer.setSize(e,t,!1),this.composer.setPixelRatio(i),this.composer.setSize(e,t),this.bloom.resolution.set(e/3,t/3),this.camera.aspect=e/t,this.camera.fov=e/t<.9?64:50,this.camera.setViewOffset(e,t,e*(.5-.31),t*(.5-.4),e,t),this.camera.updateProjectionMatrix(),this.uniforms.uScale.value=t/(2*Math.tan(this.camera.fov*Math.PI/360)),this.w=e,this.h=t}render(e,t,i){const o=this.camera,[a,f,u]=e.C;o.position.set(a,f,u),o.rotation.set(e.pitch,-e.hd,-e.roll),this.uniforms.uTime.value=i,this.clouds.material.uniforms.uCam.value.copy(o.position);const n=this.lights.geometry.attributes.color,g=[3.5,3.17,2.83,2.5];for(let h=0;h<4;h++){const m=Math.atan2(f-.8,Math.hypot(a+40+h*9,u+320))*180/Math.PI;n.setXYZ(this.papiAt+h,...m>g[h]?c.white:c.red)}n.needsUpdate=!0;const d=Math.cos(e.hd)>.7?Math.max(0,Math.min(1,1-(f-4.5)/120)):0,r=new R;o.getWorldDirection(r);for(const h of this.land)h.intensity=d*1900,h.position.set(a+Math.cos(e.hd)*h.userData.off,f-1.5,u+Math.sin(e.hd)*h.userData.off),h.target.position.set(h.position.x+r.x*120,h.position.y+r.y*120-9,h.position.z+r.z*120);this.composer.render()}}export{ht as FlightView};
