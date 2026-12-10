/* Royal Inc. — offline app shell. Upload this file next to index.html. */
var CACHE="royal-v2";
var CORE=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(CORE);}).then(function(){return self.skipWaiting();}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==CACHE&&k!=="royal-share";}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
self.addEventListener("fetch",function(e){
  var r=e.request;
  /* Share-to-app: screenshots shared from the bank app / gallery land here, are parked, and the page picks them up */
  if(r.method==="POST"&&new URL(r.url).pathname.slice(-13)==="/share-target"){
    e.respondWith((async function(){
      try{
        var fd=await r.formData();var files=fd.getAll("shots");var c=await caches.open("royal-share");
        for(var i=0;i<files.length;i++){var f=files[i];if(f&&f.size){await c.put("/share/"+Date.now()+"-"+i,new Response(f,{headers:{"Content-Type":f.type||"image/jpeg"}}));}}
      }catch(err){}
      return Response.redirect(new URL("./index.html?shared=1",self.registration.scope).href,303);
    })());
    return;
  }
  if(r.method!=="GET")return;
  var u=new URL(r.url);
  /* Data and photos always go straight to Supabase — the app itself handles offline saving */
  if(u.hostname.indexOf("supabase.co")!==-1)return;
  var isPage=r.mode==="navigate"||u.pathname.slice(-1)==="/"||u.pathname.slice(-11)==="/index.html";
  if(isPage){
    /* Newest page when online; the saved copy when offline or the connection is slow */
    e.respondWith(new Promise(function(res){
      var done=false;
      var t=setTimeout(function(){caches.match("./index.html").then(function(c){if(c&&!done){done=true;res(c);}});},4000);
      fetch(r).then(function(resp){
        clearTimeout(t);
        var cp=resp.clone();caches.open(CACHE).then(function(c){c.put("./index.html",cp);});
        if(!done){done=true;res(resp);}
      }).catch(function(){
        clearTimeout(t);
        caches.match("./index.html").then(function(c){if(!done){done=true;res(c||Response.error());}});
      });
    }));
    return;
  }
  /* Fonts, libraries and icons: use the saved copy at once, refresh it in the background */
  e.respondWith(caches.match(r).then(function(hit){
    var net=fetch(r).then(function(resp){
      if(resp&&(resp.ok||resp.type==="opaque")){var cp=resp.clone();caches.open(CACHE).then(function(c){c.put(r,cp);});}
      return resp;
    }).catch(function(){return hit;});
    return hit||net;
  }));
});
