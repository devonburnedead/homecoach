// How-to demos: one 3D character (Mixamo "Sporty Granny") moved by Mixamo motion capture, rendered to short
// looping videos in demo/<id>.mp4 with a still in demo/<id>.jpg. March, side bend, bow forward, heel curls, overhead reaches,
// chest opener, uppercuts, step-back lunges and balance are posed on the same rig in code. How they are made: tools/demo/README.md.

export const still=(id,cls="")=>`<img src="demo/${id}.jpg" class="${cls}" alt="" width="320" height="320" decoding="async">`;
export function play(box,id){
 stop(box);
 box.innerHTML=`<video src="demo/${id}.mp4" poster="demo/${id}.jpg" autoplay loop muted playsinline disablepictureinpicture></video>`;
}
export function stop(box){
 const v=box?.querySelector("video");
 if(v){try{v.pause();v.removeAttribute("src");v.load()}catch{}}
 if(box)box.innerHTML="";
}
