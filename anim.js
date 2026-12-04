// How-to demos: one 3D character (Mixamo "Sporty Granny") moved by Mixamo motion capture, rendered to short
// looping videos in demo/<id>.mp4 with a still in demo/<id>.jpg. March, side bend and bow forward are the same
// rig posed in code (Mixamo has no clip for them). How they are made: tools/demo/README.md.

export const still=(id,cls="")=>`<img src="demo/${id}.jpg" class="${cls}" alt="" width="320" height="320" loading="lazy" decoding="async">`;
export function play(box,id){
 box.innerHTML=`<video src="demo/${id}.mp4" poster="demo/${id}.jpg" autoplay loop muted playsinline disablepictureinpicture></video>`;
}
