export function still(id, cls = "") {
  const c = cls ? ` class="${cls}"` : "";
  return `<img src="demo/${id}.jpg"${c} alt="" width="320" height="320" loading="lazy" decoding="async">`;
}

export function play(box, id) {
  if (!box) return;
  stop(box);
  const v = document.createElement("video");
  v.src = `demo/${id}.mp4`;
  v.poster = `demo/${id}.jpg`;
  v.preload = "metadata";
  v.autoplay = true;
  v.loop = true;
  v.muted = true;
  v.playsInline = true;
  v.disablePictureInPicture = true;
  const fallback = () => {
    box.innerHTML = still(id);
  };
  v.onerror = fallback;
  box.appendChild(v);
  const p = v.play?.();
  if (p && typeof p.catch === "function") p.catch(fallback);
}

export function stop(box) {
  if (!box) return;
  const v = box.querySelector?.("video");
  if (v) {
    try { v.pause(); } catch {}
    v.removeAttribute?.("src");
    v.src = "";
    try { v.load(); } catch {}
  }
  box.innerHTML = "";
}
