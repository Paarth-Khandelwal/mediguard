// Dark or light: the person's own choice, or else the device's setting. Loaded in <head>, so the page never flashes in the wrong colours.
{
  const root=document.documentElement;let saved=null;
  try{saved=localStorage.getItem("mg-theme")}catch(e){}
  root.dataset.theme=saved==="light"||saved==="dark"?saved:matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
  addEventListener("DOMContentLoaded",()=>document.getElementById("theme").addEventListener("click",()=>{
    root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";
    try{localStorage.setItem("mg-theme",root.dataset.theme)}catch(e){}
  }));
}
