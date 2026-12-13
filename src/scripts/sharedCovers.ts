export {};
// One public image library shared with the campus. Existing photos remain as
// fallbacks if the campus is unavailable; only visible cards load replacements.
const campusOrigin='https://campus.tucapacitacion.com';
const targets=Array.from(document.querySelectorAll<HTMLImageElement>('img[data-campus-cover]'));
if(targets.length)void(async()=>{
 try{
  const response=await fetch(campusOrigin+'/api/course-catalog/public-covers',{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return;
  const data=await response.json() as {courses:{id:number;images:string[]}[]};
  const byId=new Map(data.courses.map(c=>[String(c.id),c.images.filter(url=>/^\/(?:api\/course-catalog\/images\/[a-f0-9]{64}|(?:course-covers|catalog-images|programas)\/[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp))$/.test(url)).map(url=>campusOrigin+url)]));
  const active=new Set<HTMLImageElement>(),indexes=new WeakMap<HTMLImageElement,number>();
  const show=(image:HTMLImageElement,index:number)=>{
   const urls=byId.get(image.dataset.campusCover||'');if(!urls?.length)return;
   const url=urls[index%urls.length],preload=new Image();preload.onload=()=>{if(!image.isConnected)return;image.removeAttribute('srcset');image.removeAttribute('sizes');image.src=url;indexes.set(image,index%urls.length);};preload.src=url;
  };
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){const image=entry.target as HTMLImageElement;if(entry.isIntersecting){active.add(image);if(!indexes.has(image))show(image,0);}else active.delete(image);}});
  for(const image of targets)observer.observe(image);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  setInterval(()=>{
    if(document.hidden||motion.matches||document.querySelector('.human-home[data-motion="paused"]')) return;
    for(const image of active)show(image,(indexes.get(image)||0)+1);
  },7000);
 }catch{/* Keep the original local course photograph. */}
})();
