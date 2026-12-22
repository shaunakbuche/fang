import{M as y,af as Te,B as j,aB as te,aC as P,aD as K,s as _,aE as W,aF as H,aG as Se,aH as ze,E as I,V as N,A as se,e as _e,aI as ye,aq as Pe,aJ as Fe,aK as Ae,aL as Re,aM as Ee,aw as Me,aN as Be,aO as De,W as Ue,S as Y,a as Ne,aP as Ie,P as Le,h as L,f as ee,c as ke,m as Oe,g as Ge,aA as D,a8 as U,a3 as ce,av as de,D as We,ay as He,K as Ve,H as Qe,o as ie,a5 as Xe}from"./three.module-hegLo-77.js";const we={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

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


		}`};class O{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}const je=new Te(-1,1,1,-1,0,1);class Ke extends j{constructor(){super(),this.setAttribute("position",new te([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new te([0,2,0,0,2,0],2))}}const Ye=new Ke;class oe{constructor(e){this._mesh=new y(Ye,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,je)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}}class $e extends O{constructor(e,s){super(),this.textureID=s!==void 0?s:"tDiffuse",e instanceof P?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=K.clone(e.uniforms),this.material=new P({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new oe(this.material)}render(e,s,i){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=i.texture),this.fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(s),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}}class pe extends O{constructor(e,s){super(),this.scene=e,this.camera=s,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,s,i){const o=e.getContext(),a=e.state;a.buffers.color.setMask(!1),a.buffers.depth.setMask(!1),a.buffers.color.setLocked(!0),a.buffers.depth.setLocked(!0);let c,h;this.inverse?(c=0,h=1):(c=1,h=0),a.buffers.stencil.setTest(!0),a.buffers.stencil.setOp(o.REPLACE,o.REPLACE,o.REPLACE),a.buffers.stencil.setFunc(o.ALWAYS,c,4294967295),a.buffers.stencil.setClear(h),a.buffers.stencil.setLocked(!0),e.setRenderTarget(i),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(s),this.clear&&e.clear(),e.render(this.scene,this.camera),a.buffers.color.setLocked(!1),a.buffers.depth.setLocked(!1),a.buffers.color.setMask(!0),a.buffers.depth.setMask(!0),a.buffers.stencil.setLocked(!1),a.buffers.stencil.setFunc(o.EQUAL,1,4294967295),a.buffers.stencil.setOp(o.KEEP,o.KEEP,o.KEEP),a.buffers.stencil.setLocked(!0)}}class Ze extends O{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}}class qe{constructor(e,s){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),s===void 0){const i=e.getSize(new _);this._width=i.width,this._height=i.height,s=new W(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:H}),s.texture.name="EffectComposer.rt1"}else this._width=s.width,this._height=s.height;this.renderTarget1=s,this.renderTarget2=s.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new $e(we),this.copyPass.material.blending=Se,this.clock=new ze}swapBuffers(){const e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,s){this.passes.splice(s,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){const s=this.passes.indexOf(e);s!==-1&&this.passes.splice(s,1)}isLastEnabledPass(e){for(let s=e+1;s<this.passes.length;s++)if(this.passes[s].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());const s=this.renderer.getRenderTarget();let i=!1;for(let o=0,a=this.passes.length;o<a;o++){const c=this.passes[o];if(c.enabled!==!1){if(c.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(o),c.render(this.renderer,this.writeBuffer,this.readBuffer,e,i),c.needsSwap){if(i){const h=this.renderer.getContext(),u=this.renderer.state.buffers.stencil;u.setFunc(h.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),u.setFunc(h.EQUAL,1,4294967295)}this.swapBuffers()}pe!==void 0&&(c instanceof pe?i=!0:c instanceof Ze&&(i=!1))}}this.renderer.setRenderTarget(s)}reset(e){if(e===void 0){const s=this.renderer.getSize(new _);this._pixelRatio=this.renderer.getPixelRatio(),this._width=s.width,this._height=s.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,s){this._width=e,this._height=s;const i=this._width*this._pixelRatio,o=this._height*this._pixelRatio;this.renderTarget1.setSize(i,o),this.renderTarget2.setSize(i,o);for(let a=0;a<this.passes.length;a++)this.passes[a].setSize(i,o)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}class Je extends O{constructor(e,s,i=null,o=null,a=null){super(),this.scene=e,this.camera=s,this.overrideMaterial=i,this.clearColor=o,this.clearAlpha=a,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new I}render(e,s,i){const o=e.autoClear;e.autoClear=!1;let a,c;this.overrideMaterial!==null&&(c=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(a=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:i),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(a),this.overrideMaterial!==null&&(this.scene.overrideMaterial=c),e.autoClear=o}}const et={uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new I(0)},defaultOpacity:{value:0}},vertexShader:`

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

		}`};class k extends O{constructor(e,s,i,o){super(),this.strength=s!==void 0?s:1,this.radius=i,this.threshold=o,this.resolution=e!==void 0?new _(e.x,e.y):new _(256,256),this.clearColor=new I(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let a=Math.round(this.resolution.x/2),c=Math.round(this.resolution.y/2);this.renderTargetBright=new W(a,c,{type:H}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let r=0;r<this.nMips;r++){const n=new W(a,c,{type:H});n.texture.name="UnrealBloomPass.h"+r,n.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(n);const p=new W(a,c,{type:H});p.texture.name="UnrealBloomPass.v"+r,p.texture.generateMipmaps=!1,this.renderTargetsVertical.push(p),a=Math.round(a/2),c=Math.round(c/2)}const h=et;this.highPassUniforms=K.clone(h.uniforms),this.highPassUniforms.luminosityThreshold.value=o,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new P({uniforms:this.highPassUniforms,vertexShader:h.vertexShader,fragmentShader:h.fragmentShader}),this.separableBlurMaterials=[];const u=[3,5,7,9,11];a=Math.round(this.resolution.x/2),c=Math.round(this.resolution.y/2);for(let r=0;r<this.nMips;r++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(u[r])),this.separableBlurMaterials[r].uniforms.invSize.value=new _(1/a,1/c),a=Math.round(a/2),c=Math.round(c/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=s,this.compositeMaterial.uniforms.bloomRadius.value=.1;const w=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=w,this.bloomTintColors=[new N(1,1,1),new N(1,1,1),new N(1,1,1),new N(1,1,1),new N(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;const b=we;this.copyUniforms=K.clone(b.uniforms),this.blendMaterial=new P({uniforms:this.copyUniforms,vertexShader:b.vertexShader,fragmentShader:b.fragmentShader,blending:se,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new I,this.oldClearAlpha=1,this.basic=new _e,this.fsQuad=new oe(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,s){let i=Math.round(e/2),o=Math.round(s/2);this.renderTargetBright.setSize(i,o);for(let a=0;a<this.nMips;a++)this.renderTargetsHorizontal[a].setSize(i,o),this.renderTargetsVertical[a].setSize(i,o),this.separableBlurMaterials[a].uniforms.invSize.value=new _(1/i,1/o),i=Math.round(i/2),o=Math.round(o/2)}render(e,s,i,o,a){e.getClearColor(this._oldClearColor),this.oldClearAlpha=e.getClearAlpha();const c=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),a&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=i.texture,e.setRenderTarget(null),e.clear(),this.fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=i.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this.fsQuad.render(e);let h=this.renderTargetBright;for(let u=0;u<this.nMips;u++)this.fsQuad.material=this.separableBlurMaterials[u],this.separableBlurMaterials[u].uniforms.colorTexture.value=h.texture,this.separableBlurMaterials[u].uniforms.direction.value=k.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[u]),e.clear(),this.fsQuad.render(e),this.separableBlurMaterials[u].uniforms.colorTexture.value=this.renderTargetsHorizontal[u].texture,this.separableBlurMaterials[u].uniforms.direction.value=k.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[u]),e.clear(),this.fsQuad.render(e),h=this.renderTargetsVertical[u];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this.fsQuad.render(e),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(i),this.fsQuad.render(e)),e.setClearColor(this._oldClearColor,this.oldClearAlpha),e.autoClear=c}getSeperableBlurMaterial(e){const s=[];for(let i=0;i<e;i++)s.push(.39894*Math.exp(-.5*i*i/(e*e))/e);return new P({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new _(.5,.5)},direction:{value:new _(.5,.5)},gaussianCoefficients:{value:s}},vertexShader:`varying vec2 vUv;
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
				}`})}getCompositeMaterial(e){return new P({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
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
				}`})}}k.BlurDirectionX=new _(1,0);k.BlurDirectionY=new _(0,1);const tt={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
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

		}`};class st extends O{constructor(){super();const e=tt;this.uniforms=K.clone(e.uniforms),this.material=new ye({name:e.name,uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader}),this.fsQuad=new oe(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,s,i){this.uniforms.tDiffuse.value=i.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},Pe.getTransfer(this._outputColorSpace)===Fe&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Ae?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Re?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Ee?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===Me?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Be?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===De&&(this.material.defines.NEUTRAL_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(s),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}}const ae=C=>{let e=C>>>0;return()=>(e=e*1664525+1013904223>>>0,e/4294967296)},d={white:[1,.93,.82],led:[.88,.91,1],sodium:[1,.68,.36],warm:[1,.82,.58],blue:[.25,.45,1],green:[.2,1,.45],red:[1,.16,.1],yellow:[1,.82,.3],car:[1,.97,.9],tail:[1,.1,.06]},me=new I("#2B2547"),it=`
  attribute float size; attribute vec3 color; attribute float phase; attribute float flash;
  uniform float uScale; uniform float uTime; uniform float uBoost; uniform float uMinPx; varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(1.0, -mv.z);
    float px = size * uScale / max(d, 150.0);
    float k = 1.0;
    if (flash > 0.5) k = 0.12 + 7.0 * step(fract(uTime * 2.0 - phase), 0.07);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.3 + phase * 40.0);
    float ext = exp(-d * 0.000033);
    vColor = color * k * mix(1.0, twinkle, smoothstep(3000.0, 12000.0, d)) * (0.18 + 0.82 * ext) * clamp(px / 1.6, 0.5, 1.0) * uBoost;
    float far = smoothstep(2500.0, 11000.0, d);
    vColor *= mix(1.0, 0.42, far * step(1.7, uMinPx));          // (film only) far lights pile up at the horizon
    gl_PointSize = clamp(px, mix(uMinPx, 1.6, far), 22.0);
    gl_Position = projectionMatrix * mv;
  }`,ge=`
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float halo = pow(max(0.0, 1.0 - r), 4.5);
    float core = exp(-r * r * 9.0);            // a round, soft dot at any size
    gl_FragColor = vec4(vColor * (halo * 0.3 + core * 1.8), 1.0);
  }`,ot=`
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
  }`,at=`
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
  }`,rt=`
  varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform sampler2D uGlow; uniform vec3 uCam; uniform float uAlpha;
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
    gl_FragColor = vec4(mix(vec3(0.17, 0.15, 0.28), col, fade), a * 0.8 * (0.25 + 0.75 * fade) * uAlpha);
  }`;function lt(){const s=document.createElement("canvas");s.width=1024,s.height=4096;const i=s.getContext("2d"),o=ae(11),a=4096/3300,c=r=>1024/2+r*1024/45,h=r=>4096-r*a;i.fillStyle="#26282C",i.fillRect(0,0,1024,4096);for(let r=0;r<16e3;r++){const n=31+o()*22;i.fillStyle=`rgba(${n},${n},${n+4},.45)`,i.fillRect(o()*1024,o()*4096,1+o()*2,1+o()*3)}for(const r of[150,3150]){const n=i.createLinearGradient(0,h(r-450),0,h(r+450));n.addColorStop(0,"rgba(10,10,12,0)"),n.addColorStop(.5,"rgba(10,10,12,.55)"),n.addColorStop(1,"rgba(10,10,12,0)"),i.fillStyle=n,i.fillRect(c(-9),h(r+450),c(9)-c(-9),h(r-450)-h(r+450))}for(const r of[330,2970])for(let n=0;n<420;n++){const p=(o()+o()-1)*7.5,S=r+(o()-.5)*560,F=18+o()*80;i.fillStyle=`rgba(9,9,11,${.08+o()*.13})`,i.fillRect(c(p),h(S+F),Math.max(2,1024/45*(.5+o()*.9)),Math.abs(h(S)-h(S+F)))}i.fillStyle="#D8D6CC",i.globalAlpha=.92;const u=(r,n,p,S)=>i.fillRect(c(Math.min(r,n)),h(Math.max(p,S)),Math.abs(c(n)-c(r)),Math.abs(h(p)-h(S)));u(-21.5,-20.6,0,3300),u(20.6,21.5,0,3300);for(const[r,n]of[[0,1],[3300,-1]]){for(let p=0;p<8;p++)for(const S of[-1,1])u(S*(3+p*2.3),S*(4.8+p*2.3),r+n*6,r+n*36);for(const p of[-1,1])u(p*8.5,p*14.5,r+n*400,r+n*455);for(const p of[150,300,550,700,850])for(const S of[-1,1])for(const F of[0,1,2].slice(0,p<400?3:p<700?2:1))u(S*(6+F*2.6),S*(7.6+F*2.6),r+n*p,r+n*(p+22))}for(let r=70;r<3230;r+=50)u(-.45,.45,r,r+30);const w=(r,n,p)=>{i.save(),i.translate(1024/2,h(n)),p&&i.rotate(Math.PI),i.scale(1,2.8),i.font="900 64px Arial, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText(r,0,0),i.restore()};w("26L",70,!1),w("08R",3230,!0),i.globalAlpha=1;const b=new ie(s);return b.colorSpace=Y,b.anisotropy=16,b.wrapS=b.wrapT=Xe,b}function ve(C,e,s,i){const o=document.createElement("canvas");o.width=o.height=s;const a=o.getContext("2d");a.fillStyle="#000",a.fillRect(0,0,s,s);const c=(u,w)=>[(u/i+.5)*s,(w/i+.5)*s];a.globalCompositeOperation="lighter";for(const u of C){const[w,b]=c(u.x,u.z),r=u.r/i*s*1.5,n=a.createRadialGradient(w,b,0,w,b,r);n.addColorStop(0,`rgba(255,255,255,${.5*u.d})`),n.addColorStop(.5,`rgba(255,255,255,${.18*u.d})`),n.addColorStop(1,"rgba(255,255,255,0)"),a.fillStyle=n,a.fillRect(w-r,b-r,r*2,r*2)}a.lineCap="round";for(const u of e)if(u.lit){const[w,b]=c(u.x,u.z),[r,n]=c(u.x+u.dx*u.len,u.z+u.dz*u.len);a.strokeStyle="rgba(255,255,255,.14)",a.lineWidth=Math.max(1,140/i*s),a.beginPath(),a.moveTo(w,b),a.lineTo(r,n),a.stroke()}return new ie(o)}function xe(){const C=document.createElement("canvas");C.width=256,C.height=64;const e=C.getContext("2d"),s=ae(5);e.fillStyle="#0A0B10",e.fillRect(0,0,256,64);for(let o=6;o<60;o+=10)for(let a=4;a<252;a+=7)if(s()<.4){const c=s();e.fillStyle=c<.7?`rgba(255,214,150,${.6+s()*.4})`:`rgba(200,225,255,${.6+s()*.4})`,e.fillRect(a,o,4,5)}const i=new ie(C);return i.colorSpace=Y,i}class ht{constructor(e,s=null){this.world=s;const i=this.renderer=new Ue({canvas:e,antialias:!1,powerPreference:"high-performance"});i.toneMapping=Me,i.toneMappingExposure=1,i.outputColorSpace=Y,this.scene=new Ne,this.scene.fog=new Ie(me,62e-6),this.camera=new Le(50,1,1,7e4),this.camera.rotation.order="YXZ",this.uniforms={uScale:{value:600},uTime:{value:0},uBoost:{value:1},uMinPx:{value:1.6}},this.build();const o=new W(4,4,{type:H,samples:2});this.composer=new qe(i,o),this.composer.addPass(new Je(this.scene,this.camera)),this.bloom=new k(new _(256,256),.6,.42,.62),this.composer.addPass(this.bloom),this.composer.addPass(new st)}points(e,s){const i=e.length,o=new Float32Array(i*3),a=new Float32Array(i*3),c=new Float32Array(i),h=new Float32Array(i),u=new Float32Array(i);e.forEach(([n,p,S,F,R,V=0,$=0],E)=>{o.set([n,p,S],E*3),a.set(F,E*3),c[E]=R,h[E]=V,u[E]=$});const w=new j;w.setAttribute("position",new L(o,3)),w.setAttribute("color",new L(a,3)),w.setAttribute("size",new L(c,1)),w.setAttribute("phase",new L(h,1)),w.setAttribute("flash",new L(u,1));const b=new P({uniforms:this.uniforms,vertexShader:it,fragmentShader:ge,blending:se,depthWrite:!1,transparent:!0,...s}),r=new ee(w,b);return r.frustumCulled=!1,this.scene.add(r),r}build(){const e=this.scene,s=ae(2020),i=[],o=this.world;let a=!1;const c=(t,l)=>o&&Math.abs(t-o.cx)<o.ext/2&&Math.abs(l-o.cz)<o.ext/2,h=(t,l,f,g,m,x,v)=>{a&&c(t,f)||i.push([t,l,f,g,m,x,v])},u=new y(new ke(6e4,32,16),new P({side:Oe,depthWrite:!1,fog:!1,uniforms:{uHaze:{value:me},uCity:{value:new _(3e4,9e3).normalize()}},vertexShader:"varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }",fragmentShader:at}));u.renderOrder=-10,e.add(u),this.sky=u;const w=[];for(let t=0;t<900;t++){const l=s()*6.283,f=Math.asin(.06+s()*.94);w.push(Math.cos(f)*Math.sin(l)*5e4,Math.sin(f)*5e4,-Math.cos(f)*Math.cos(l)*5e4)}const b=new j;b.setAttribute("position",new te(w,3)),this.stars=new ee(b,new Ge({color:"#C9D4FF",size:1.3,sizeAttenuation:!1,fog:!1,transparent:!0,opacity:.75,depthWrite:!1})),this.stars.frustumCulled=!1,e.add(this.stars),a=!0;const r=[{x:-4200,z:1500,r:3200,d:1},{x:2600,z:2200,r:1500,d:.85},{x:-1500,z:-9500,r:1600,d:.8},{x:6500,z:-6e3,r:1800,d:.8},{x:-9e3,z:7e3,r:2200,d:.9},{x:9e3,z:9e3,r:1700,d:.75},{x:-12e3,z:-6e3,r:2600,d:.9},{x:14e3,z:-1e3,r:2e3,d:.7}];for(let t=0;t<20;t++){let l,f;do l=(s()-.5)*52e3,f=(s()-.5)*52e3;while(Math.hypot(l,f+1600)<3500);r.push({x:l,z:f,r:250+s()*700,d:.5+s()*.4})}for(const t of r){const l=s()*Math.PI,f=90+s()*60,g=Math.cos(l),m=Math.sin(l);for(let v=-t.r;v<=t.r;v+=f)for(const T of[0,1])for(let M=-t.r;M<=t.r;M+=170){const z=T?M+85:v,B=T?v:M+85,q=Math.hypot(z,B)/t.r;if(q>1||s()>(1-q*q)*1.25*t.d)continue;const Ce=s()<.5?d.led:d.sodium;for(let G=M;G<M+170;G+=34){const ne=Math.sin(G*.0016+t.x*.001+v*.011)*30+(s()-.5)*7,he=T?G:v+ne,fe=T?v+ne:G,ue=t.x+he*g-fe*m,J=t.z+he*m+fe*g;Math.abs(ue)<800&&J<900&&J>-4100||h(ue,6,J,Ce,2.1,s())}}const x=Math.round(t.r*t.r/5200*t.d);for(let v=0;v<x;v++){const T=s()*6.283,M=Math.sqrt(s())*t.r,z=t.x+Math.cos(T)*M,B=t.z+Math.sin(T)*M;Math.abs(z)<800&&B<900&&B>-4100||h(z,3+s()*9,B,d.warm,.9+s()*.6,s())}}for(let t=0;t<90;t++){const l=(s()-.5)*56e3,f=(s()-.5)*56e3;Math.hypot(l,f+1600)<2500||h(l,4,f,d.warm,1.4,s())}const n=[{x:-3e4,z:1700,dx:1,dz:0,len:62e3,lit:!0},{x:6e3,z:4200,dx:-1,dz:0,len:3e4,lit:!0},{x:22e3,z:-1500,dx:-.6,dz:.8,len:26e3,lit:!1},{x:-8e3,z:-24e3,dx:.2,dz:1,len:48e3,lit:!0},{x:-26e3,z:5e3,dx:1,dz:-.1,len:5e4,lit:!1}];for(let t=0;t<8;t++){const l=s()*6.283;n.push({x:(s()-.5)*4e4,z:(s()-.5)*4e4,dx:Math.cos(l),dz:Math.sin(l),len:8e3+s()*16e3,lit:s()<.3})}const p={x:3e4,z:9e3,r:12e3},S=t=>1400*Math.sin(t/5200)+600*Math.sin(t/1700+2);for(let t=0;t<15e3;t++){const l=s()*6.283,f=Math.pow(s(),.62)*p.r,g=p.x+Math.cos(l)*f,m=p.z+Math.sin(l)*f*1.45;Math.abs(g-(p.x+S(m-p.z)))<420||h(g,5+s()*18,m,s()<.66?d.sodium:s()<.5?d.led:d.warm,1.5+s()*1.1,s())}for(let t=0;t<12;t++){const l=t/12*6.283+s()*.3,f=Math.cos(l),g=Math.sin(l);for(let m=800;m<p.r*(1.05+s()*.55);m+=55){const x=p.x+f*m,v=p.z+g*m*1.4;Math.abs(x-(p.x+S(v-p.z)))<380||h(x,9,v,d.sodium,2.3,s())}}for(let t=0;t<14;t++){const l=p.x+1200+s()*2600-1300,f=p.z+2200+(s()-.5)*2400;h(l,60+s()*190,f,d.red,1.9,s(),s()<.5?1:0)}r.push({x:p.x,z:p.z,r:13500,d:.62});for(const t of n){const l=Math.hypot(t.dx,t.dz);if(t.dx/=l,t.dz/=l,t.lit)for(let f=0;f<t.len;f+=40)for(const g of[-14,14]){const m=t.x+t.dx*f-t.dz*g,x=t.z+t.dz*f+t.dx*g;Math.abs(m)<900&&x<1e3&&x>-4200||h(m,10,x,d.sodium,2.6,s())}}if(a=!1,o){for(let t=r.length-1;t>=0;t--)c(r[t].x,r[t].z)&&r.splice(t,1);r.push(...o.towns.map(t=>({...t,osm:!0}))),n.length=0}this.roads=n,this.towns=r;for(let t=0;t>=-3300;t-=60)for(const l of[-23,23])h(l,.5,t,t<-2700?d.yellow:d.white,1.7,s());for(let t=-7.5;t>=-3300;t-=15)h(0,.2,t,t<-3e3||t<-2400&&Math.round(t/15)%2?d.red:d.white,1.05,s());for(let t=-60;t>=-900;t-=30)for(const l of[-15,-12,-9,9,12,15])h(l,.2,t,d.white,1.3,s()),h(l,.2,-3300-t,d.white,1.3,s());for(let t=-24;t<=24;t+=3)h(t,.4,1.5,d.green,1.9,s()),h(t,.4,-3301.5,d.red,1.8,s());let F=0;for(let t=30;t<=900;t+=30){for(let l=-6;l<=6;l+=3)h(l,1,t,d.white,1.9,s());h(0,1.6,t,d.white,2.7,1-F++/30,1)}for(let t=-30;t<=30;t+=3)h(t,1,300,d.white,1.9,s());this.papiAt=i.length;for(let t=0;t<4;t++)h(-40-t*9,.8,-320,d.white,2.5,0);if(!o){for(let t=80;t>=-3350;t-=30)h(182,.2,t,d.green,1,s()),h(168,.3,t,d.blue,1.15,s()),h(196,.3,t,d.blue,1.15,s());for(const t of[-250,-900,-1600,-2300,-3100])for(let l=30;l<=175;l+=15)h(l,.2,t,d.green,1.2,s());for(let t=0;t<70;t++)h(320+s()*620,22,-450-s()*2150,d.warm,4.5,s());for(let t=0;t<500;t++)h(300+s()*700,1+s()*6,-400-s()*2250,s()<.5?d.warm:d.led,1.5,s())}if(o){const t={sod:[d.sodium,2.2,7],led:[d.led,2.2,7],warm:[d.warm,1.5,4],cool:[d.led,2.7,9],green:[d.green,1.05,.2],amber:[d.yellow,1.2,.3],mast:[d.warm,4.6,24]};for(const l in t){const f=o.lights[l]||[],[g,m,x]=t[l];for(let v=0;v<f.length;v+=2)i.push([f[v],x,f[v+1],g,m*(1.25+s()*.5),s()])}}this.lights=this.points(i);const R=92e3,V=ve(o?r.filter(t=>!t.osm):r,n,1024,R),$=o?ve(r,n,1024,R):V;if(o&&o.maps){const[t,l]=o.maps;t.colorSpace=l.colorSpace=Y,t.anisotropy=l.anisotropy=8;const f=new y(new D(o.ext,o.ext),new U({map:t,roughness:1,emissive:new I("#FFFFFF"),emissiveMap:l,emissiveIntensity:.75}));f.rotation.x=-Math.PI/2,f.position.set(o.cx,.02,o.cz),e.add(f),this.mapGround=f}const E=new y(new D(R,R),new U({color:"#0C0E12",roughness:1,emissive:new I("#FFA866"),emissiveMap:V,emissiveIntensity:.2}));E.rotation.x=-Math.PI/2,e.add(E);const Z=new y(new D(45,3300),new U({map:lt(),roughness:.82,metalness:0}));if(Z.rotation.x=-Math.PI/2,Z.position.set(0,.05,-1650),e.add(Z),o){const t=xe();for(const[l,f,g,m,x]of o.boxes){const v=t.clone();v.needsUpdate=!0,v.wrapS=ce,v.repeat.set(Math.max(1,Math.round(Math.max(g,m)/120)),1);const T=new y(new de(g,x,m),new U({color:"#0E1015",roughness:.7,emissive:"#FFFFFF",emissiveMap:v,emissiveIntensity:x>20?.8:.35}));T.position.set(l,x/2,f),e.add(T)}}else{const t=new U({color:"#202227",roughness:.9}),l=new y(new D(23,3450),t);l.rotation.x=-Math.PI/2,l.position.set(182,.04,-1640),e.add(l);for(const m of[-250,-900,-1600,-2300,-3100]){const x=new y(new D(160,23),t);x.rotation.x=-Math.PI/2,x.position.set(102,.04,m),e.add(x)}const f=new y(new D(720,2300),new U({color:"#2C2E33",roughness:.85,emissive:"#FFE2B0",emissiveIntensity:.1}));f.rotation.x=-Math.PI/2,f.position.set(650,.03,-1525),e.add(f);const g=xe();for(const[m,x,v,T,M]of[[880,-900,120,420,22],[900,-2e3,140,520,26],[760,-2800,90,200,14]]){const z=g.clone();z.needsUpdate=!0,z.wrapS=ce,z.repeat.set(T/120,1);const B=new y(new de(v,M,T),new U({color:"#0E1015",roughness:.7,emissive:"#FFFFFF",emissiveMap:z,emissiveIntensity:.7}));B.position.set(m,M/2,x),e.add(B)}}const Q=new y(new D(R,R),new P({transparent:!0,depthWrite:!1,side:We,uniforms:{uTime:this.uniforms.uTime,uGlow:{value:$},uCam:{value:new N},uAlpha:{value:1}},vertexShader:"varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",fragmentShader:rt}));Q.rotation.x=-Math.PI/2,Q.position.y=1050,e.add(Q),this.clouds=Q;const X=[];for(const t of n){const l=Math.round(t.len/260);for(let f=0;f<l;f++){const g=f%2?1:-1,m=g*4;X.push([t.x-t.dz*m+(g<0?t.dx*t.len:0),t.z+t.dx*m+(g<0?t.dz*t.len:0),t.dx*g,t.dz*g,t.len,s()*t.len,22+s()*10,g>0?d.car:d.tail])}}if(o)for(const[t,l,f,g,m,x]of o.cars){const v=x>1?Math.max(1,Math.round(m/70)):s()<.5?1:0;for(let T=0;T<v;T++){const M=s()<.5?1:-1,z=M*3.5;X.push([t-g*z+(M<0?f*m:0),l+f*z+(M<0?g*m:0),f*M,g*M,m,s()*m,20+s()*12,M>0?d.car:d.tail])}}const A=new j,be=X.length,re=(t,l)=>new L(new Float32Array(be*l),l);["position","dir","color"].forEach(t=>A.setAttribute(t,re(t,3))),["len","offs","speed"].forEach(t=>A.setAttribute(t,re(t,1))),X.forEach(([t,l,f,g,m,x,v,T],M)=>{A.attributes.position.setXYZ(M,t,1.5,l),A.attributes.dir.setXYZ(M,f,0,g),A.attributes.color.setXYZ(M,...T),A.attributes.len.setX(M,m),A.attributes.offs.setX(M,x),A.attributes.speed.setX(M,v)}),this.cars=new ee(A,new P({uniforms:this.uniforms,vertexShader:ot,fragmentShader:ge,blending:se,depthWrite:!1,transparent:!0})),this.cars.frustumCulled=!1,e.add(this.cars),this.hemi=new He("#3A4A7A","#05060A",.12),e.add(this.hemi);const le=this.moon=new Ve("#9FB0FF",.15);le.position.set(-3e3,6e3,2e3),e.add(le),this.land=[-1.6,1.6].map(t=>{const l=new Qe("#FFF4E0",0,900,.3,.65,2);return l.userData.off=t,e.add(l,l.target),l})}resize(e,s){const i=Math.min(window.devicePixelRatio||1,1,1600/Math.max(e,1));this.renderer.setPixelRatio(i),this.renderer.setSize(e,s,!1),this.composer.setPixelRatio(i),this.composer.setSize(e,s),this.bloom.resolution.set(e/3,s/3),this.camera.aspect=e/s,this.camera.fov=e/s<.9?64:50,this.camera.setViewOffset(e,s,e*(.5-.31),s*(.5-.4),e,s),this.camera.updateProjectionMatrix(),this.uniforms.uScale.value=s/(2*Math.tan(this.camera.fov*Math.PI/360)),this.w=e,this.h=s}render(e,s,i){const o=this.camera,[a,c,h]=e.C;o.position.set(a,c,h),o.rotation.set(e.pitch,-e.hd,-e.roll),this.uniforms.uTime.value=i,this.clouds.material.uniforms.uCam.value.copy(o.position);const u=this.lights.geometry.attributes.color,w=[3.5,3.17,2.83,2.5];for(let n=0;n<4;n++){const p=Math.atan2(c-.8,Math.hypot(a+40+n*9,h+320))*180/Math.PI;u.setXYZ(this.papiAt+n,...p>w[n]?d.white:d.red)}u.needsUpdate=!0;const b=Math.cos(e.hd)>.7?Math.max(0,Math.min(1,1-(c-4.5)/120)):0,r=new N;o.getWorldDirection(r);for(const n of this.land)n.intensity=b*1900*(this.landK||1),n.position.set(a+Math.cos(e.hd)*n.userData.off,c-1.5,h+Math.sin(e.hd)*n.userData.off),n.target.position.set(n.position.x+r.x*120,n.position.y+r.y*120-9,n.position.z+r.z*120);this.composer.render()}}export{ht as FlightView};
