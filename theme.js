// Dark or light: the person's own choice, or else the device's setting. Loaded in <head>, so the page never flashes in the wrong colours.
{
  const root=document.documentElement;let saved=null;
  try{saved=localStorage.getItem("mg-theme")}catch(e){}
  root.dataset.theme=saved==="light"||saved==="dark"?saved:matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
  const bar=()=>{document.querySelector("meta[name=theme-color]").content=getComputedStyle(root).getPropertyValue("--window").trim()}; // the phone browser's bar matches the page
  bar();
  addEventListener("DOMContentLoaded",()=>document.getElementById("theme").addEventListener("click",()=>{
    root.dataset.theme=root.dataset.theme==="dark"?"light":"dark";bar();
    try{localStorage.setItem("mg-theme",root.dataset.theme)}catch(e){}
  }));
}
