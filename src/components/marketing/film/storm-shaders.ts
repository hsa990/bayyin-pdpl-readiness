/**
 * Everything here is cheap on purpose: many visitors' browsers draw this on the processor.
 * Light, bend and haze are worked out per vertex. A pixel costs one texture read and a soft edge.
 * Each material is its own program, because a software renderer runs every branch.
 */
export const SKY = `uniform vec3 uGlow;uniform vec3 uGlowColour;uniform float uDay;
vec3 sky(vec3 d){
 vec3 c=mix(vec3(.020,.044,.056),vec3(.045,.094,.112),smoothstep(.15,.95,d.y*.5+.5));
 float g=max(0.,dot(d,uGlow)),g2=g*g,g4=g2*g2,g16=g4*g4*g4*g4,g64=g16*g16*g16*g16;
 c+=uGlowColour*(vec3(.075,.105,.12)*g4+vec3(.30,.31,.30)*g16+vec3(.98,.93,.84)*g64);
 vec3 day=mix(vec3(.50,.55,.56),vec3(.955,.94,.905),smoothstep(-.24,.01,d.y));
 day=mix(day,vec3(.985,.975,.95),smoothstep(.0,.5,d.y));
 return mix(c,day,uDay);}`;

/** Up to three places on the screen where sheets sink into the haze, so words stay readable: centre and half size, and how much. */
const CALM = `uniform vec4 uCalm[3];uniform vec3 uCalmBy;
float calmAt(vec2 p,vec4 r,float by){vec2 q=abs(p-r.xy)/r.zw;q*=q;q*=q;return by*(1.-smoothstep(.45,1.5,q.x+q.y));}
float calm(vec2 p){return max(calmAt(p,uCalm[0],uCalmBy.x),max(calmAt(p,uCalm[1],uCalmBy.y),calmAt(p,uCalm[2],uCalmBy.z)));}`;

const PAPER_LIGHT = `
vec3 tone(vec3 c){return 1.06*(1.-exp(-1.75*pow(max(c,0.),vec3(1.5))));}
vec3 lit(vec3 n,vec3 L,vec3 V,float at){float d=dot(n,L),front=max(0.,d),through=max(0.,-d),s=pow(max(0.,dot(n,normalize(L+V))),22.);
 return tone(vec3(1.10,1.03,.95)*front*at+vec3(.96,.84,.72)*through*.62*at+vec3(.9,.9,.9)*s*.35*at+vec3(.075,.145,.205)*(.8+.45*n.y));}
// A coloured sheet keeps its colour in every light: only its brightness changes, never its hue.
vec3 dye(vec3 c,vec3 t){float s=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b));s=clamp(s*3.,0.,1.);float l=dot(c,vec3(.34,.5,.16));return mix(c,vec3(.22+1.02*l),s)*t;}`;

export const SHEET_VERTEX = `attribute vec4 iP,iQ,iB,iC,iD;
uniform vec3 uLight;uniform vec2 uFog;uniform float uKey,uPixel;${SKY}${CALM}${PAPER_LIGHT}
varying vec2 vQ;varying vec3 vA,vB,vF;varying vec4 vM;varying float vL;
#ifdef WORD
attribute vec4 iWP,iWQ;uniform mat4 uEye;uniform vec4 uBox;varying vec3 vW;
#endif
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
 vec2 flat2=position.xy*vec2(1.,1.41421);
 // the sheet is drawn a little larger than it is, so its edge can fade instead of ending in steps
 float grow=iD.x*.6+.004+2.2*uPixel*distance(iP.xyz,cameraPosition)/iP.w;
 vec2 g=flat2+sign(position.xy)*grow*step(.499,abs(position.xy));
 float c=cos(iB.y),s=sin(iB.y),k=g.x*c+g.y*s,o=-g.x*s+g.y*c,w=iB.x*.22;
 float z=iB.x*(k*k-.17)+w*sin(k*4.6+iB.z)+iB.x*.55*k*o;
 float dk=2.*iB.x*k+w*4.6*cos(k*4.6+iB.z)+iB.x*.55*o,dq=iB.x*.55*k;
 vec3 n=rot(iQ,normalize(vec3(-(dk*c-dq*s),-(dk*s+dq*c),1.)));
 vec3 P=iP.xyz+rot(iQ,vec3(g,z)*iP.w),v=P-cameraPosition;float dist=length(v);vec3 D=v/dist;
 vec3 L=uLight-P;float ld=length(L);L/=ld;float at=uKey*iD.w*min(1.7,30./(8.+ld));
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 float f=smoothstep(uFog.x,uFog.y,dist);
vec2 at2=gl_Position.xy/max(.01,gl_Position.w);
#ifdef FRONT
 f=max(f,calmAt(at2,uCalm[0],uCalmBy.x));
#else
 f=max(f,calm(at2)*(1.-iD.z));
#endif
 vA=mix(dye(lit(n,L,-D,at),iC.rgb),vec3(1.0,.985,.955)*(.56+.50*max(0.,dot(n,normalize(vec3(-.45,.8,.25))))),iD.z)*(1.-f);
 vB=mix(dye(lit(-n,L,-D,at),iC.rgb),vec3(.84,.85,.84),iD.z)*(1.-f);
 vF=sky(D)*f;
 // a sheet seen exactly from its side would be a row of steps, so it fades
 float side=smoothstep(.012+.05*iC.a,.085+.13*iC.a,abs(dot(n,D)));
 // how much smoother the print of a blurred sheet is, from the size of a pixel on it
 vL=max(0.,log2(max(1.,iD.x*iP.w/(uPixel*dist)))-.6);
 vQ=g;vM=vec4(iB.w,iD.x,iD.y*side,iC.a);
#ifdef WORD
 vec4 e=uEye*vec4(iWP.xyz+rot(iWQ,vec3(g,z)*iWP.w),1.);
 vW=vec3((e.xy-uBox.xy*e.w)*uBox.zw,e.w);
#endif
}`;

/** kind: storm = one of 16 designs, page = a texture of its own, word = a design with ink painted over it. */
export const sheetFragment = (kind: "storm" | "page" | "word") => `uniform sampler2D map;varying vec2 vQ;varying vec3 vA,vB,vF;varying vec4 vM;varying float vL;
${kind === "word" ? "uniform sampler2D uWord;uniform float uInk;varying vec3 vW;" : kind === "page" ? "uniform float uBlank;" : ""}
void main(){
 vec2 e=vec2(.5,.7071)-abs(vQ);float sd=min(e.x,e.y),fw=max(1e-5,fwidth(sd)),w=max(vM.y,fw*1.3);
 float a=clamp(sd/w+.5,0.,1.);a=a*a*(3.-2.*a)*vM.z;${kind === "storm" ? "" : "if(a<.01)discard;"}
 vec2 uv=clamp(vec2(gl_FrontFacing?vQ.x:-vQ.x,vQ.y)*vec2(.984,.696)+.5,.008,.992);
 ${kind === "page" ? "" : "float t=floor(vM.x+.5);uv=(vec2(mod(t,4.),3.-floor(t*.25))+uv)*.25;"}
 vec3 c=texture2D(map,uv,vL).rgb;
 ${kind === "page" ? "c=mix(c,vec3(.965,.953,.925),uBlank);" : ""}
 if(!gl_FrontFacing)c=mix(vec3(.90,.895,.855),c,.05);
 ${kind === "word" ? "float k=texture2D(uWord,vW.xy/vW.z).r*uInk*(gl_FrontFacing?1.:.12);c=mix(c*mix(.55,1.,smoothstep(.0,.035,sd)),vec3(.026,.040,.047)+c*.012,smoothstep(.25,.75,k));" : ""}
 float ao=mix(1.,.66+.34*(1.-smoothstep(.0,.25,sd)),vM.w);
 gl_FragColor=vec4(c*(gl_FrontFacing?vA:vB)*ao+vF,a);}`;

export const DOME_VERTEX = `${SKY}varying vec3 c;void main(){c=sky(normalize(position));gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`;
export const DOME_FRAGMENT = `varying vec3 c;void main(){float n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));gl_FragColor=vec4(c+(n-.5)/170.,1.);}`;

export const FLOOR_VERTEX = `${SKY}uniform float uSide;varying vec2 v;varying vec3 F;varying float f;
void main(){v=uv;vec3 p=position*vec3(uSide,1.,1.);F=sky(normalize(p-cameraPosition));f=smoothstep(36.,60.,length(position));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const FLOOR_FRAGMENT = `uniform sampler2D map;uniform float uShow;varying vec2 v;varying vec3 F;varying float f;void main(){gl_FragColor=vec4(F+texture2D(map,v).rgb*uShow*(1.-f),1.);}`;

/** A thread is a narrow ribbon that always faces the lens. Plain lines end in steps. uWide: its width, in half screens. */
export const THREAD_VERTEX = `attribute vec3 tint,other;attribute vec2 at;uniform vec2 uWide;varying vec3 c;varying vec2 a;
void main(){c=tint;a=at;vec4 p=projectionMatrix*viewMatrix*vec4(position,1.),q=projectionMatrix*viewMatrix*vec4(other,1.);
 vec2 d=(q.xy/max(.01,q.w)-p.xy/max(.01,p.w))/uWide;d/=max(1e-5,length(d));p.xy+=vec2(-d.y,d.x)*uWide*at.y*p.w;gl_Position=p;}`;
export const THREAD_FRAGMENT = `uniform float uGrown,uShow;varying vec3 c;varying vec2 a;void main(){float e=1.-abs(a.y);gl_FragColor=vec4(c,uShow*min(1.,e*1.8)*step(a.x,uGrown));}`;

/** The body of each stack: hundreds of page edges. The loose sheets lie around it. */
export const REAM_VERTEX = `attribute vec3 tint;attribute vec3 turn;uniform float uLanded,uBurn,uLeave,uSink,uKey;uniform vec3 uLight;varying vec2 v;varying vec3 c;varying float h;
void main(){v=uv;vec3 p=position;float full=smoothstep(0.,1.,uLanded),out0=turn.y<0.?0.:clamp((uLeave-turn.y*.03)/.3,0.,1.);
 float top=full*(1.-out0);p.y*=top;v.y*=top;p.y-=turn.z*uSink;h=p.y;
 vec3 L=normalize(uLight-p);float d=max(0.,dot(normal,L))*.75+.30+.34*max(0.,dot(normal,normalize(cameraPosition-p)));
 c=mix(vec3(.80,.82,.82),tint,clamp(uBurn*6.-turn.x*5.,0.,1.))*d*mix(.42,1.,smoothstep(0.,7.,p.y));
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const REAM_FRAGMENT = `uniform sampler2D map;varying vec2 v;varying vec3 c;varying float h;void main(){if(h<.05)discard;gl_FragColor=vec4(c*texture2D(map,v).rgb,1.);}`;

/** The fronts of the steps, with what to do written on them. They rise one after the other. */
export const STRIP_VERTEX = `attribute float at;attribute float foot;uniform float uBuilt,uTall;varying vec2 v;varying float f,r;
void main(){float e=smoothstep(0.,1.,clamp(uBuilt*1.8-at*.8,0.,1.));v=uv;vec3 p=position;p.y=mix(foot,p.y,e);vec4 m=viewMatrix*vec4(p,1.);r=smoothstep(12.,16.,uTall/-m.z);f=(1.-smoothstep(34.,70.,-m.z)*.35)*smoothstep(0.,.25,e);gl_Position=projectionMatrix*m;}`;
/** Writing that would be too small to read is left out. All steps are in the list beside them. */
export const STRIP_FRAGMENT = `uniform sampler2D map;varying vec2 v;varying float f,r;void main(){if(f<.02)discard;gl_FragColor=vec4(mix(vec3(.941,.663,.227),texture2D(map,v).rgb,r)*f,1.);}`;

export const BAR_VERTEX = `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const BAR_FRAGMENT = `uniform vec3 uColour;uniform float uShow;varying vec2 v;void main(){float y=abs(v.y-.5)*2.;gl_FragColor=vec4(uColour,(1.-smoothstep(.12,.24,y)+.2*(1.-y)*(1.-y))*uShow);}`;
