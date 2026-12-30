precision mediump float;
varying vec4 v_Color;
uniform samplerCube  qpicture;
varying vec2 v_texCoord;
varying vec3 v_normal;
void main(void){
  vec4 texturecolor =  textureCube(qpicture, normalize(v_normal));
  gl_FragColor=vec4(texturecolor);
}