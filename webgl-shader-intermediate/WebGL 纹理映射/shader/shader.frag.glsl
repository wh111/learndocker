precision mediump float;
varying vec4 v_Color;
uniform sampler2D qpicture;
varying vec2 v_texCoord;
void main(void){
  vec4 texturecolor =  texture2D(qpicture, v_texCoord*2.);
  gl_FragColor=vec4(texturecolor);
}