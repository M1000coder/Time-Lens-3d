'use strict';
const C=window.TimeLensCore,$=id=>document.getElementById(id);
const shared=C.readShareParams(location.search);
const state={lat:shared.lat??48.8566,lon:shared.lon??2.3522,name:shared.name||'Paris, France',year:shared.year,layer:shared.layer,style:shared.style,camera:'orbit',gyro:false,compare:false,playing:false,buildings:[],roads:[],water:[],parks:[],trees:[],lamps:[],photos:[],walking:false,follow:false,virtual:false,recording:false,heading:0,pitch:0,player:{x:0,y:0},origin:{lat:shared.lat??48.8566,lon:shared.lon??2.3522},speed:4,time:13,season:'summer',quality:'auto',ghost:0,aiPalette:null,street:'',gpsAccuracy:null};
let map,compareMap,currentStyle='osm',lastSearchAt=0,playTimer=null,gyroHandler=null;
const LIBERTY='https://tiles.openfreemap.org/styles/liberty';
const OHM='https://www.openhistoricalmap.org/map-styles/main/main.json';
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(t._h);t._h=setTimeout(()=>t.hidden=true,2600);}
function status(msg){$('status').textContent=msg;}
function eraName(y){return y<1700?'Early modern':y<1800?'18th century':y<1900?'19th century':y<1914?'Belle Époque':y<1945?'Interwar / WWII era':y<1970?'Post-war boom':y<2000?'Late 20th century':y<2016?'Early digital era':'Today';}
function effectiveLayer(){return state.layer==='auto'?C.layerForYear(state.year,state.lat,state.lon):state.layer;}
function effectiveStyle(){return state.style==='auto'?C.eraStyle(state.year):state.style;}
function applyEra(){document.body.className='era-'+effectiveStyle()+(state.walking?' walking':'')+(state.virtual?' virtual-walk':'')+' camera-first'+(document.body.classList.contains('show-search')?' show-search':'')+(document.body.classList.contains('show-sources')?' show-sources':'');$('yearLabel').textContent=state.year;$('eraLabel').textContent=eraName(state.year);$('yearRange').value=state.year;document.querySelectorAll('.datePresets button').forEach(b=>b.classList.toggle('active',+b.dataset.year===state.year));updateCameraHud();}
function sourceLabel(){return{osm:'OpenStreetMap today',ohm:'OpenHistoricalMap',ign1950:'IGN aerial 1950–1965',ign1965:'IGN aerial 1965–1980',ign1980:'IGN aerial 1980–1995',ignNow:'IGN aerial today',ignPlan:'Plan IGN'}[effectiveLayer()]||effectiveLayer();}
function updateCameraHud(){const place=$('cameraPlace'),line=$('cameraMetaLine'),acc=$('cameraAccuracy');if(place)place.textContent=state.street&&state.follow?state.street:state.name;if(line)line.textContent=`${state.year} · ${eraName(state.year)} · ${sourceLabel()} · reconstruction + archives`;if(acc)acc.textContent=state.follow?`GPS ±${Math.round(state.gpsAccuracy||0)} m · heading ${Math.round(state.heading)}° · walk physically`:'Place preview · tap camera to use GPS';}
function portalLinks(){const g=C.googleLinks(state.lat,state.lon,state.name);const q=encodeURIComponent(state.name+' '+state.year);
 const links=[['Google Maps today',g.maps],['Google Street View today',g.street],['Google Earth',g.earth],['OpenHistoricalMap',`https://www.openhistoricalmap.org/#map=16/${state.lat}/${state.lon}`],['IGN Remonter le temps','https://remonterletemps.ign.fr/'],['Gallica archives',`https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent('gallica all "'+state.name+'"')}`],['Wikimedia Commons',`https://commons.wikimedia.org/w/index.php?search=${q}`],['Europeana',`https://www.europeana.eu/en/search?query=${q}`],['Mapillary',`https://www.mapillary.com/app/?lat=${state.lat}&lng=${state.lon}&z=17`],['OpenAerialMap','https://openaerialmap.org/']];
 $('portalLinks').innerHTML=links.map(([n,u])=>`<a target="_blank" rel="noopener" href="${u}">${n} ↗</a>`).join('');}
function updatePlace(){ $('placeName').textContent=state.name;portalLinks();applyEra();updateUrl();updateCameraHud();}
function updateUrl(){history.replaceState(null,'','?'+C.shareParams({lat:state.lat,lon:state.lon,year:state.year,layer:state.layer,style:state.style,name:state.name}));}
function addCustomLayers(){if(!map||!map.isStyleLoaded())return;
 for(const id of['ign1950','ign1965','ign1980','ignNow','ignPlan']){const src='src-'+id;if(!map.getSource(src)){map.addSource(src,{type:'raster',tiles:[C.ignTileUrl(id,'{z}','{x}','{y}')],tileSize:256,attribution:'© IGN — Licence Ouverte 2.0'});map.addLayer({id:'layer-'+id,type:'raster',source:src,layout:{visibility:'none'},paint:{'raster-opacity':0.92,'raster-fade-duration':450}});}}
 const empty={type:'FeatureCollection',features:[]};
 for(const id of['water','parks','roads','buildings'])if(!map.getSource(id))map.addSource(id,{type:'geojson',data:empty});
 if(!map.getLayer('water-fill'))map.addLayer({id:'water-fill',type:'fill',source:'water',paint:{'fill-color':'#38bdf8','fill-opacity':.55}});
 if(!map.getLayer('parks-fill'))map.addLayer({id:'parks-fill',type:'fill',source:'parks',paint:{'fill-color':'#22c55e','fill-opacity':.42}});
 if(!map.getLayer('roads-line'))map.addLayer({id:'roads-line',type:'line',source:'roads',paint:{'line-color':'#f8fafc','line-width':['interpolate',['linear'],['zoom'],14,1,18,7],'line-opacity':.75}});
 if(!map.getLayer('buildings-3d'))map.addLayer({id:'buildings-3d',type:'fill-extrusion',source:'buildings',paint:{'fill-extrusion-color':['match',['get','timeState'],'future','#64748b','gone','#f59e0b','#e7c9a9'],'fill-extrusion-height':['get','height'],'fill-extrusion-base':0,'fill-extrusion-opacity':['match',['get','timeState'],'present',.94,.28],'fill-extrusion-vertical-gradient':true}});
 refreshBuildingTime();applyLayerVisibility();}
function applyLayerVisibility(){if(!map||!map.isStyleLoaded())return;const layer=effectiveLayer();for(const id of['ign1950','ign1965','ign1980','ignNow','ignPlan'])if(map.getLayer('layer-'+id))map.setLayoutProperty('layer-'+id,'visibility',layer===id?'visible':'none');
 const label={osm:'OpenFreeMap / OpenStreetMap today',ohm:'OpenHistoricalMap filtered by year',ign1950:'IGN aerial archive 1950–1965',ign1965:'IGN aerial archive 1965–1980',ign1980:'IGN aerial archive 1980–1995',ignNow:'IGN aerial imagery today',ignPlan:'Plan IGN'}[layer];
 status(`${state.year} · ${label}. 3D buildings are a reconstruction; archive layers are real source imagery when available.`);}
function filterOhmByDate(){if(!map||currentStyle!=='ohm'||!map.isStyleLoaded())return;const y=state.year;for(const layer of map.getStyle().layers||[]){if(!layer['source-layer'])continue;try{const old=map.getFilter(layer.id);const dateFilter=['all',['<=',['coalesce',['get','start_decdate'],-9999],y],['>=',['coalesce',['get','end_decdate'],9999],y]];map.setFilter(layer.id,old?['all',old,dateFilter]:dateFilter);}catch(e){}}}
function setBaseLayer(){const layer=effectiveLayer();const wanted=layer==='ohm'?'ohm':'osm';
 if(wanted!==currentStyle){currentStyle=wanted;map.setStyle(wanted==='ohm'?OHM:LIBERTY);map.once('style.load',()=>{addCustomLayers();filterOhmByDate();applyLayerVisibility();});}
 else{filterOhmByDate();applyLayerVisibility();}}
function refreshBuildingTime(){if(!map||!map.getSource||!map.getSource('buildings'))return;for(const f of state.buildings)f.properties.timeState=C.visibleAtYear(f.properties.tags||{},state.year);map.getSource('buildings').setData({type:'FeatureCollection',features:state.buildings});}
function setYear(y,announce=true){state.year=C.clamp(Math.round(y),1700,2026);state.aiPalette=null;applyEra();setBaseLayer();refreshBuildingTime();updateUrl();updateStreetLabel();if(announce)status(`${state.year} — ${eraName(state.year)}. Layer: ${effectiveLayer()}. Known buildings fade when outside their dates.`);}
function flyToPlace(zoom=17){map.flyTo({center:[state.lon,state.lat],zoom,pitch:state.camera==='first'?78:58,bearing:map.getBearing(),duration:1400,essential:true});}
function initMap(){if(!window.maplibregl){status('Map library could not load. Check connection, then reload. Examples and archive links remain available.');return;}
 map=new maplibregl.Map({container:'map',style:LIBERTY,center:[state.lon,state.lat],zoom:16.6,pitch:58,bearing:-18,antialias:true,canvasContextAttributes:{preserveDrawingBuffer:true},attributionControl:{compact:true}});
 map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');
 map.on('load',()=>{addCustomLayers();setBaseLayer();load3D(false);});
 map.on('moveend',()=>{const c=map.getCenter();if(C.haversine({lat:state.lat,lon:state.lon},{lat:c.lat,lon:c.lng})>900){state.lat=c.lat;state.lon=c.lng;state.name='Map centre';updatePlace();}});
 setupCameraTouch();}

function seeded(n){let x=Math.sin(n*99991)*10000;return x-Math.floor(x);}
function fallbackScene(){const features=[];const mLat=1/111320,mLon=1/(111320*Math.cos(state.lat*Math.PI/180));let k=0;
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){if((i===0||j===0)&&seeded(i*10+j)>.25)continue;const cx=state.lon+i*42*mLon,cy=state.lat+j*42*mLat,w=(13+seeded(k)*13)*mLon,h=(13+seeded(k+50)*13)*mLat;
 features.push({type:'Feature',properties:{height:6+seeded(k+90)*28,tags:{start_date:String(1780+Math.floor(seeded(k+7)*220))},timeState:'present',fallback:true},geometry:{type:'Polygon',coordinates:[[[cx-w,cy-h],[cx+w,cy-h],[cx+w,cy+h],[cx-w,cy+h],[cx-w,cy-h]]]}});k++;}
 return features;}
function setGeo(id,features){if(map&&map.getSource(id))map.getSource(id).setData({type:'FeatureCollection',features});}
async function load3D(announce=true){if(!map)return;const cacheKey=`tl3d:${state.lat.toFixed(4)},${state.lon.toFixed(4)}`;
 try{const cached=localStorage.getItem(cacheKey);if(cached){const data=JSON.parse(cached);state.buildings=data.buildings||[];state.roads=data.roads||[];state.water=data.water||[];state.parks=data.parks||[];state.trees=data.trees||[];state.lamps=data.lamps||[];setGeo('roads',state.roads);setGeo('water',state.water);setGeo('parks',state.parks);prepareWalkWorld();refreshBuildingTime();if(announce)status(`Loaded ${state.buildings.length} cached 3D buildings instantly.`);return;}}catch(e){}
 status('Streaming nearby OpenStreetMap buildings, roads, water and parks…');
 const q=`[out:json][timeout:20];(way["building"](around:520,${state.lat},${state.lon});way["highway"](around:520,${state.lat},${state.lon});way["natural"="water"](around:700,${state.lat},${state.lon});way["leisure"="park"](around:700,${state.lat},${state.lon}););out geom tags;`;
 try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q)});if(!r.ok)throw new Error('Overpass '+r.status);const json=await r.json();
  const buildings=[],roads=[],water=[],parks=[];
  for(const el of json.elements||[]){if(!el.geometry||el.geometry.length<2)continue;const coords=el.geometry.map(p=>[p.lon,p.lat]);const tags=el.tags||{};
   if(tags.building&&coords.length>3){if(coords[0][0]!==coords.at(-1)[0]||coords[0][1]!==coords.at(-1)[1])coords.push(coords[0]);buildings.push({type:'Feature',properties:{height:C.buildingHeight(tags),tags,timeState:'present',name:tags.name||''},geometry:{type:'Polygon',coordinates:[coords]}});}
   else if(tags.highway)roads.push({type:'Feature',properties:{tags},geometry:{type:'LineString',coordinates:coords}});
   else if(tags.natural==='water'&&coords.length>3)water.push({type:'Feature',properties:{tags},geometry:{type:'Polygon',coordinates:[coords]}});
   else if(tags.leisure==='park'&&coords.length>3)parks.push({type:'Feature',properties:{tags},geometry:{type:'Polygon',coordinates:[coords]}});}
  state.buildings=buildings.length?buildings:fallbackScene();state.roads=roads;state.water=water;state.parks=parks;setGeo('roads',roads);setGeo('water',water);setGeo('parks',parks);refreshBuildingTime();prepareWalkWorld();
  try{localStorage.setItem(cacheKey,JSON.stringify({buildings:state.buildings.slice(0,900),roads:roads.slice(0,500),water,parks,trees:state.trees.slice(0,300),lamps:state.lamps.slice(0,200)}));}catch(e){}
  status(`3D ready: ${state.buildings.length} buildings streamed. Heights/dates come from OSM tags when present; missing values are estimated and labelled reconstruction.`);
 }catch(e){state.buildings=fallbackScene();prepareWalkWorld();refreshBuildingTime();status('Live OSM stream unavailable, so a labelled offline reconstruction example is shown. Archive layers and links still work.');}}
async function searchPlace(text){const coords=C.parseCoordinates(text);if(coords){state.lat=coords.lat;state.lon=coords.lon;state.name=text;updatePlace();enterCameraAtPlace();return;}
 const now=Date.now();if(now-lastSearchAt<1100)await new Promise(r=>setTimeout(r,1100-(now-lastSearchAt)));lastSearchAt=Date.now();status('Searching OpenStreetMap Nominatim…');
 const url='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(text);
 const r=await fetch(url,{headers:{'Accept-Language':'en'}});if(!r.ok)throw new Error('Search failed');const data=await r.json();if(!data.length){toast('Place not found');return;}
 state.lat=+data[0].lat;state.lon=+data[0].lon;state.name=data[0].display_name.split(',').slice(0,3).join(',');updatePlace();enterCameraAtPlace();findPhotos();}
function stripHtml(s){const d=document.createElement('div');d.innerHTML=s||'';return d.textContent.trim();}
async function findPhotos(){status('Searching Wikimedia Commons archive photos near this place…');
 const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',generator:'geosearch',ggsnamespace:'6',ggscoord:`${state.lat}|${state.lon}`,ggsradius:'10000',ggslimit:'40',prop:'imageinfo|coordinates',iiprop:'url|extmetadata',iiurlwidth:'640'});
 try{const r=await fetch('https://commons.wikimedia.org/w/api.php?'+params);const json=await r.json();const pages=json.query?.pages||[];
  state.photos=pages.map(p=>{const ii=p.imageinfo?.[0]||{},m=ii.extmetadata||{};const year=C.parseYear(stripHtml(m.DateTimeOriginal?.value||m.DateTime?.value||p.title));return{title:p.title.replace(/^File:/,''),thumb:ii.thumburl,url:ii.descriptionurl,year,artist:stripHtml(m.Artist?.value||'Unknown'),license:stripHtml(m.LicenseShortName?.value||'See source'),lat:p.coordinates?.[0]?.lat,lon:p.coordinates?.[0]?.lon};}).filter(p=>p.thumb&&/\.(jpe?g|png)$/i.test(p.title));
  state.photos.sort((a,b)=>Math.abs((a.year||state.year)-state.year)-Math.abs((b.year||state.year)-state.year));
  $('photos').innerHTML=state.photos.slice(0,12).map(p=>`<article class="photo"><img loading="lazy" src="${p.thumb}" alt=""><div><b>${p.year||'Date unknown'}</b> · ${p.title}<br><small>${p.artist} · ${p.license}<br><a target="_blank" rel="noopener" href="${p.url}">Source & licence ↗</a></small></div></article>`).join('')||'<p class="muted">No geolocated Commons photo found within 10 km. Try Gallica, Europeana or IGN portals below.</p>';
  status(`${state.photos.length} Wikimedia Commons photos found; closest to ${state.year} shown first.`);
 }catch(e){$('photos').innerHTML='<p class="muted">Wikimedia search unavailable right now. Official archive portals remain below.</p>';}}
async function europeana(){const key=$('europeanaKey').value.trim();localStorage.setItem('tl-europeana',key);if(!key){toast('Add your free Europeana key first');return;}
 const url='https://api.europeana.eu/record/v2/search.json?rows=12&reusability=open&query='+encodeURIComponent(state.name+' '+state.year);
 const r=await fetch(url,{headers:{'X-Api-Key':key}});const j=await r.json();const items=j.items||[];
 $('photos').innerHTML=items.map(i=>`<article class="photo">${i.edmPreview?.[0]?`<img src="${i.edmPreview[0]}" alt="">`:''}<div><b>${(i.year?.[0]||'')}</b> ${(i.title?.[0]||'Archive item')}<br><small>${(i.dataProvider?.[0]||'Europeana')} · ${(i.rights?.[0]||'See rights')}<br><a target="_blank" rel="noopener" href="${i.guid}">Source ↗</a></small></div></article>`).join('')||'<p class="muted">No open Europeana result for this query.</p>';}
async function mapillary(){const token=$('mapillaryToken').value.trim();localStorage.setItem('tl-mapillary',token);if(!token){toast('Add your free Mapillary token first');return;}
 const d=.01,bbox=[state.lon-d,state.lat-d,state.lon+d,state.lat+d].join(',');
 const url=`https://graph.mapillary.com/images?fields=id,captured_at,thumb_1024_url,computed_geometry&bbox=${bbox}&limit=20`;
 const r=await fetch(url,{headers:{Authorization:'OAuth '+token}});const j=await r.json();const items=(j.data||[]).sort((a,b)=>Math.abs(new Date(a.captured_at).getFullYear()-state.year)-Math.abs(new Date(b.captured_at).getFullYear()-state.year));
 $('photos').innerHTML=items.slice(0,12).map(i=>`<article class="photo"><img src="${i.thumb_1024_url}" alt=""><div><b>${new Date(i.captured_at).getFullYear()}</b> Street-level image<br><small>Mapillary contributors · CC BY-SA 4.0</small></div></article>`).join('')||'<p class="muted">No Mapillary image nearby.</p>';}
async function aiBrief(){const key=$('aiKey').value.trim();localStorage.setItem('tl-ai',key);if(!key){toast('Add an optional free OpenRouter key first');return;}
 $('aiOut').textContent='Asking free AI with source guardrails…';
 const sources=state.photos.slice(0,6).map(p=>`${p.year||'?'} ${p.title} (${p.license})`).join('; ')||'No photo source loaded';
 const prompt=`Describe what ${state.name} may have looked like in ${state.year}. Separate: verified from loaded sources, plausible reconstruction, unknown. Never invent archive documents. Loaded sources: ${sources}. Layer: ${effectiveLayer()}. End with one JSON line only: {"palette":{"wall":["#hex","#hex"],"roof":["#hex"],"trim":"#hex","road":"#hex","tree":"#hex"}} using plausible era colours, not claimed as archival fact.`;
 try{const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({model:'openrouter/free',messages:[{role:'user',content:prompt}]})});const j=await r.json();const txt=j.choices?.[0]?.message?.content||'AI unavailable.';$('aiOut').textContent=txt;try{const m=txt.match(/\{"palette"[\s\S]*\}/);const pal=JSON.parse(m[0]).palette;const clean=a=>(Array.isArray(a)?a:[a]).filter(C.validHex);const cand={wall:clean(pal.wall),roof:clean(pal.roof),trim:C.validHex(pal.trim)?pal.trim:null,road:C.validHex(pal.road)?pal.road:null,tree:C.validHex(pal.tree)?pal.tree:null};if(cand.wall.length&&cand.roof.length){state.aiPalette={...C.paletteForYear(state.year,state.lat,state.lon),...cand,trim:cand.trim||'#fff7e6',road:cand.road||'#555b60',tree:cand.tree||'#4f7a3a'};toast('AI era palette applied to reconstruction');}}catch(e){}}catch(e){$('aiOut').textContent='AI request failed. The archive sources above remain the evidence.';}}

function setCamera(mode){state.camera=mode;if(!map)return;
 if(mode==='first'){map.dragPan.disable();map.easeTo({zoom:18.4,pitch:79,duration:900});$('cameraBtn').textContent='🧍';status('First-person camera: drag to look around, pinch/wheel to move closer, gyro to turn the phone like a camera.');}
 else{map.dragPan.enable();map.easeTo({zoom:16.6,pitch:56,duration:900});$('cameraBtn').textContent='🎥';status('Orbit camera: drag to move, right-drag / two fingers to tilt and rotate.');}}
function setupCameraTouch(){const el=map.getCanvas();let dragging=false,last=null;
 el.addEventListener('pointerdown',e=>{if(state.camera!=='first')return;dragging=true;last={x:e.clientX,y:e.clientY};el.setPointerCapture(e.pointerId);});
 el.addEventListener('pointermove',e=>{if(!dragging||state.camera!=='first'||!last)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};
  map.jumpTo({bearing:map.getBearing()-dx*.28,pitch:C.clamp(map.getPitch()-dy*.18,25,84)});});
 const end=()=>dragging=false;el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
 el.addEventListener('wheel',e=>{if(state.camera!=='first')return;e.preventDefault();map.jumpTo({zoom:C.clamp(map.getZoom()+(e.deltaY<0?.18:-.18),14,19.5)});},{passive:false});}
async function toggleGyro(){if(state.gyro){window.removeEventListener('deviceorientation',gyroHandler);state.gyro=false;$('gyroBtn').textContent='🧭';toast('Gyro camera off');return;}
 try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){const p=await DeviceOrientationEvent.requestPermission();if(p!=='granted')throw new Error('denied');}
  if(!state.walking)setCamera('first');let smoothB=state.walking?state.heading:(map?map.getBearing():0),smoothP=state.walking?state.pitch:(map?map.getPitch():60);
  gyroHandler=e=>{if(e.alpha==null)return;const heading=(360-e.alpha)%360;const pitch=C.clamp(78-Math.abs((e.beta||45)-45)*.55,35,84);
   smoothB=C.smoothHeading(smoothB,heading,.18);smoothP+=(pitch-smoothP)*.16;if(state.walking){state.heading=smoothB;state.pitch=C.clamp((78-smoothP)*.55,-28,32);}else if(map)map.jumpTo({bearing:smoothB,pitch:smoothP});};
  window.addEventListener('deviceorientation',gyroHandler);state.gyro=true;$('gyroBtn').textContent='🟢';status('Gyro camera live: turn the phone and the historical 3D view follows in real time.');
 }catch(e){toast('Gyro permission unavailable; drag to look around');}}
async function requestFullscreenLandscape(){try{await document.documentElement.requestFullscreen();}catch(e){}try{await screen.orientation.lock('landscape');}catch(e){}}
async function cinema(){if(!state.walking)toggleWalk(true);await requestFullscreenLandscape();toast('Historical camera: rotate phone landscape');}
function toggleCompare(){state.compare=!state.compare;$('compareHandle').hidden=!state.compare;
 if(state.compare&&!compareMap&&window.maplibregl){compareMap=new maplibregl.Map({container:'mapCompare',style:LIBERTY,center:[state.lon,state.lat],zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing(),interactive:false,attributionControl:false});
  map.on('move',()=>{if(state.compare&&compareMap)compareMap.jumpTo({center:map.getCenter(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()});});}
 $('mapCompare').style.display=state.compare?'block':'none';status(state.compare?'Before/after: left is selected year, right is today. Drag the white handle.':'Compare off.');}
function setupCompareDrag(){const h=$('compareHandle');let drag=false;h.addEventListener('pointerdown',e=>{drag=true;h.setPointerCapture(e.pointerId);});
 h.addEventListener('pointermove',e=>{if(!drag)return;const pct=C.clamp(e.clientX/innerWidth*100,5,95);h.style.left=pct+'%';$('mapCompare').style.clipPath=`inset(0 0 0 ${pct}%)`;});
 h.addEventListener('pointerup',()=>drag=false);}
function capture(){if(state.walking){try{const a=document.createElement('a');a.download=C.captureFilename(state.year,state.name,'png');a.href=$('walkCanvas').toDataURL('image/png');a.click();toast('Walk PNG saved');return;}catch(e){}}
 try{map.once('render',()=>{const a=document.createElement('a');a.download=C.captureFilename(state.year,state.name,'png');a.href=map.getCanvas().toDataURL('image/png');a.click();toast('PNG saved');});map.triggerRepaint();}
 catch(e){toast('Capture blocked by tile CORS; use phone screenshot');}}
function favorites(){try{return JSON.parse(localStorage.getItem('tl-favorites')||'[]');}catch(e){return[];}}
function refreshFavorites(){$('favSelect').innerHTML='<option value="">Favorites…</option>'+favorites().map((f,i)=>`<option value="${i}">${f.name} · ${f.year}</option>`).join('');}
function bind(){
 $('searchForm').addEventListener('submit',async e=>{e.preventDefault();try{await searchPlace($('searchInput').value.trim());}catch(err){toast('Search unavailable');}});
 $('locateBtn').onclick=()=>startHistoricalCamera(true);
 $('cameraBtn').onclick=()=>setCamera(state.camera==='first'?'orbit':'first');
 $('cinemaBtn').onclick=cinema;$('gyroBtn').onclick=toggleGyro;$('compareBtn').onclick=toggleCompare;$('captureBtn').onclick=capture;
 $('shareBtn').onclick=async()=>{updateUrl();try{await navigator.share({title:'Time Lens 3D',text:`${state.name} in ${state.year}`,url:location.href});}catch(e){await navigator.clipboard.writeText(location.href);toast('Share link copied');}};
 $('yearRange').addEventListener('input',e=>setYear(+e.target.value,false));
 $('yearRange').addEventListener('change',e=>setYear(+e.target.value,true));
 $('playBtn').onclick=()=>{state.playing=!state.playing;$('playBtn').textContent=state.playing?'⏸':'▶';
  if(state.playing){if(state.year>=2026)setYear(1700,false);playTimer=setInterval(()=>{setYear(state.year+2,false);if(state.year>=2026){state.playing=false;$('playBtn').textContent='▶';clearInterval(playTimer);}},90);}
  else clearInterval(playTimer);};
 $('layerSelect').value=state.layer;$('styleSelect').value=state.style;
 $('layerSelect').onchange=e=>{state.layer=e.target.value;setBaseLayer();updateUrl();};
 $('styleSelect').onchange=e=>{state.style=e.target.value;applyEra();updateUrl();};
 $('load3dBtn').onclick=()=>load3D(true);$('photosBtn').onclick=findPhotos;
 $('panelToggle').onclick=()=>$('panel').classList.toggle('closed');
 $('favBtn').onclick=()=>{const f=favorites();f.unshift({name:state.name,lat:state.lat,lon:state.lon,year:state.year});localStorage.setItem('tl-favorites',JSON.stringify(f.slice(0,30)));refreshFavorites();toast('Favorite saved locally');};
 $('favSelect').onchange=e=>{const f=favorites()[+e.target.value];if(!f)return;Object.assign(state,f);updatePlace();flyToPlace();setYear(f.year);load3D();};
 $('europeanaBtn').onclick=()=>europeana().catch(()=>toast('Europeana unavailable'));
 $('mapillaryBtn').onclick=()=>mapillary().catch(()=>toast('Mapillary unavailable'));
 $('aiBtn').onclick=aiBrief;
 for(const [id,key] of[['europeanaKey','tl-europeana'],['mapillaryToken','tl-mapillary'],['aiKey','tl-ai']])$(id).value=localStorage.getItem(key)||'';
 if(innerWidth<760)$('panel').classList.add('closed');
 $('walkBtn').onclick=()=>toggleWalk();$('exitWalkBtn').onclick=()=>toggleWalk(false);$('followBtn').onclick=toggleFollow;$('recenterBtn').onclick=recenterWalk;$('walkGyroBtn').onclick=toggleGyro;$('archiveGhostBtn').onclick=()=>{state.ghost=state.ghost?0:.45;$('ghostRange').value=state.ghost*100;applyGhost();};
 document.querySelectorAll('.presets button').forEach(b=>b.onclick=()=>setYear(+b.dataset.year));
 $('timeSelect').onchange=e=>state.time=+e.target.value;$('seasonSelect').onchange=e=>state.season=e.target.value;$('qualitySelect').onchange=e=>state.quality=e.target.value;$('speedRange').oninput=e=>state.speed=+e.target.value;$('ghostRange').oninput=e=>{state.ghost=+e.target.value/100;applyGhost();};
 $('startCameraBtn').onclick=()=>startHistoricalCamera(true);
 $('launchDemoBtn').onclick=()=>startHistoricalCamera(false);
 $('launchSearchBtn').onclick=()=>{document.body.classList.add('show-search');$('searchInput').focus();};
 $('cameraSearchBtn').onclick=()=>{document.body.classList.toggle('show-search');if(document.body.classList.contains('show-search'))$('searchInput').focus();};
 $('cameraSourcesBtn').onclick=()=>{$('panel').classList.remove('closed');document.body.classList.toggle('show-sources');};
 $('cameraPhotoBtn').onclick=capture;$('cameraRecordBtn').onclick=toggleRecord;$('virtualWalkBtn').onclick=toggleVirtualWalk;
 document.querySelectorAll('.datePresets button').forEach(b=>b.onclick=()=>setYear(+b.dataset.year));
 setupWalkControls();setupCompareDrag();refreshFavorites();}
updatePlace();bind();initMap();applyEra();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});

/* ===== Walk-the-street engine: streamed OSM + procedural era reconstruction ===== */
const walk={ctx:null,mini:null,raf:0,last:0,fps:60,joy:{x:0,y:0},keys:{},zones:new Map(),queue:[],loading:false,abort:null,world:{buildings:[],roads:[],water:[],parks:[],trees:[],lamps:[]},lastZone:'',lastReverse:0,watchId:null,quality:'balanced',frame:0,gpsTarget:null,recorder:null,recordChunks:[]};
function applyGhost(){const c=$('walkCanvas');if(c)c.style.opacity=String(1-state.ghost*.55);}
function playerLatLon(){return C.unproject(state.player.x,state.player.y,state.origin);}
function setPlayerFromLatLon(lat,lon){state.origin={lat,lon};state.player={x:0,y:0};prepareWalkWorld();}
function featureLocal(f){const g=f.geometry;if(!g)return null;const conv=coords=>coords.map(([lon,lat])=>C.project(lat,lon,state.origin));
 if(g.type==='Polygon')return{...f,local:conv(g.coordinates[0])};if(g.type==='LineString')return{...f,local:conv(g.coordinates)};if(g.type==='Point')return{...f,local:C.project(g.coordinates[1],g.coordinates[0],state.origin)};return null;}
function prepareWalkWorld(){walk.world={buildings:(state.buildings||[]).map(featureLocal).filter(Boolean),roads:(state.roads||[]).map(featureLocal).filter(Boolean),water:(state.water||[]).map(featureLocal).filter(Boolean),parks:(state.parks||[]).map(featureLocal).filter(Boolean),trees:(state.trees||[]).map(featureLocal).filter(Boolean),lamps:(state.lamps||[]).map(featureLocal).filter(Boolean)};
 if(!walk.world.buildings.length){state.buildings=fallbackScene();walk.world.buildings=state.buildings.map(featureLocal).filter(Boolean);}
 updateStreetLabel();}
function mergeFeatures(kind,features){const seen=new Set((state[kind]||[]).map(f=>f.properties?.osmId||JSON.stringify(f.geometry.coordinates?.[0]||f.geometry.coordinates)));let added=0;
 for(const f of features){const id=f.properties?.osmId||JSON.stringify(f.geometry.coordinates?.[0]||f.geometry.coordinates);if(!seen.has(id)){state[kind].push(f);seen.add(id);added++;}}
 if(state[kind].length>2400)state[kind]=state[kind].slice(-2400);return added;}
async function streamZone(key){if(walk.zones.has(key))return walk.zones.get(key);const c=C.zoneCenter(key);
 const cacheKey='tlzone:'+key;try{const cached=localStorage.getItem(cacheKey);if(cached){const d=JSON.parse(cached);walk.zones.set(key,d);mergeZoneData(d);return d;}}catch(e){}
 const q=`[out:json][timeout:18];(way["building"](around:430,${c.lat},${c.lon});way["highway"](around:430,${c.lat},${c.lon});way["natural"="water"](around:520,${c.lat},${c.lon});way["leisure"~"park|garden"](around:520,${c.lat},${c.lon});way["landuse"~"grass|forest|meadow"](around:520,${c.lat},${c.lon});node["natural"="tree"](around:430,${c.lat},${c.lon});node["highway"="street_lamp"](around:430,${c.lat},${c.lon}););out geom tags;`;
 walk.abort=new AbortController();const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q),signal:walk.abort.signal});
 if(!r.ok)throw new Error('Overpass '+r.status);const json=await r.json();const d={buildings:[],roads:[],water:[],parks:[],trees:[],lamps:[]};
 for(const el of json.elements||[]){const tags=el.tags||{};
  if(el.type==='node'&&el.lat!=null){const f={type:'Feature',properties:{tags,osmId:'n'+el.id},geometry:{type:'Point',coordinates:[el.lon,el.lat]}};if(tags.natural==='tree')d.trees.push(f);else if(tags.highway==='street_lamp')d.lamps.push(f);continue;}
  if(!el.geometry||el.geometry.length<2)continue;const coords=el.geometry.map(p=>[p.lon,p.lat]);
  if(tags.building&&coords.length>3){if(coords[0][0]!==coords.at(-1)[0]||coords[0][1]!==coords.at(-1)[1])coords.push(coords[0]);d.buildings.push({type:'Feature',properties:{height:C.buildingHeight(tags),tags,timeState:'present',name:tags.name||'',osmId:'w'+el.id},geometry:{type:'Polygon',coordinates:[coords]}});}
  else if(tags.highway)d.roads.push({type:'Feature',properties:{tags,osmId:'w'+el.id},geometry:{type:'LineString',coordinates:coords}});
  else if(tags.natural==='water'&&coords.length>3)d.water.push({type:'Feature',properties:{tags,osmId:'w'+el.id},geometry:{type:'Polygon',coordinates:[coords]}});
  else if((tags.leisure||tags.landuse)&&coords.length>3)d.parks.push({type:'Feature',properties:{tags,osmId:'w'+el.id},geometry:{type:'Polygon',coordinates:[coords]}});}
 walk.zones.set(key,d);if(walk.zones.size>12)walk.zones.delete(walk.zones.keys().next().value);
 try{localStorage.setItem(cacheKey,JSON.stringify({buildings:d.buildings.slice(0,700),roads:d.roads.slice(0,400),water:d.water,parks:d.parks,trees:d.trees.slice(0,250),lamps:d.lamps.slice(0,160)}));}catch(e){}
 mergeZoneData(d);return d;}
function mergeZoneData(d){for(const k of['buildings','roads','water','parks','trees','lamps'])mergeFeatures(k,d[k]||[]);prepareWalkWorld();refreshBuildingTime();}
function queueZones(){const p=playerLatLon(),cur=C.zoneKey(p.lat,p.lon);if(cur===walk.lastZone&&walk.queue.length===0)return;walk.lastZone=cur;
 const[a,b]=cur.split(':').map(Number),ahead={lat:p.lat+Math.cos(state.heading*Math.PI/180)*.004,lon:p.lon+Math.sin(state.heading*Math.PI/180)*.004/(Math.cos(p.lat*Math.PI/180)||1)};
 const keys=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)keys.push((a+i)+':'+(b+j));
 keys.sort((x,y)=>{const cx=C.zoneCenter(x),cy=C.zoneCenter(y);return C.haversine(ahead,cx)-C.haversine(ahead,cy);});
 walk.queue=keys.filter(k=>!walk.zones.has(k));processZoneQueue();}
async function processZoneQueue(){if(walk.loading)return;walk.loading=true;
 while(walk.queue.length){const key=walk.queue.shift();try{await streamZone(key);}catch(e){if(e.name==='AbortError')break;}
  await new Promise(r=>setTimeout(r,120));}
 walk.loading=false;updatePerf();}
function nearestStreet(){let best=null,bd=1e9;for(const r of walk.world.roads){const name=r.properties?.tags?.name;if(!name)continue;for(let i=0;i<r.local.length-1;i++){const d=C.segmentDistance(state.player,r.local[i],r.local[i+1]);if(d<bd){bd=d;best=name;}}}return bd<90?best:null;}
function updateStreetLabel(){const name=nearestStreet()||state.name||'Street';state.street=name;const el=$('streetName');if(el)el.textContent=`${name} · ${state.year}`;
 const meta=$('walkMeta');if(meta)meta.textContent=`${eraName(state.year)} · reconstruction + archives · ${walk.world.buildings.length} buildings streamed`;}
async function reverseStreet(){const now=Date.now();if(now-walk.lastReverse<15000)return;walk.lastReverse=now;const p=playerLatLon();
 try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${p.lat}&lon=${p.lon}`,{headers:{'Accept-Language':'en'}});const j=await r.json();const a=j.address||{};const label=[a.road,a.suburb||a.city_district,a.city||a.town||a.village].filter(Boolean).join(', ');if(label){state.name=label;state.street=a.road||label;updatePlace();updateStreetLabel();}}catch(e){}}
function toggleWalk(force){const on=force==null?!state.walking:force;state.walking=on;document.body.classList.toggle('walking',on);
 $('walkCanvas').hidden=!on;$('walkHud').hidden=!on;$('walkBtn').textContent=on?'🧍':'🚶';document.body.classList.toggle('walking',on);
 if(on){setPlayerFromLatLon(state.lat,state.lon);resizeWalk();queueZones();load3D(false);findPhotos();walk.last=performance.now();cancelAnimationFrame(walk.raf);walk.raf=requestAnimationFrame(walkLoop);
  status(`Historical camera ${state.year}: turn the phone to look, physically walk with GPS to move, change the huge date dial. Joystick is only secondary virtual walk.`);toast('Historical camera · '+state.year);}
 else{cancelAnimationFrame(walk.raf);const p=playerLatLon();state.lat=p.lat;state.lon=p.lon;updatePlace();if(map)map.jumpTo({center:[state.lon,state.lat],zoom:17,pitch:58,bearing:state.heading});}}
function recenterWalk(){if(state.follow&&navigator.geolocation){navigator.geolocation.getCurrentPosition(p=>{setPlayerFromLatLon(p.coords.latitude,p.coords.longitude);state.lat=p.coords.latitude;state.lon=p.coords.longitude;queueZones();toast('Recentered on GPS');},()=>toast('GPS unavailable'),{enableHighAccuracy:true,timeout:8000});}
 else{state.player={x:0,y:0};queueZones();toast('Recentered');}}
function updateGpsPosition(lat,lon,accuracy,heading){state.gpsAccuracy=accuracy;$('accuracy').textContent=`GPS accuracy ±${Math.round(accuracy||0)} m`;
 const here=playerLatLon(),dist=C.haversine(here,{lat,lon}),action=C.gpsAnchorAction(dist,accuracy);
 if(action==='reorigin'||action==='snap'||!walk.gpsTarget){setPlayerFromLatLon(lat,lon);walk.gpsTarget={x:0,y:0};}
 else if(action==='follow'){walk.gpsTarget=C.project(lat,lon,state.origin);}
 state.lat=lat;state.lon=lon;if(Number.isFinite(heading)&&!state.gyro)state.heading=C.smoothHeading(state.heading,heading,.35);
 queueZones();reverseStreet();updateCameraHud();}
function toggleFollow(){state.follow=!state.follow;$('followBtn').textContent=state.follow?'🟢 GPS':'◎ GPS';
 if(state.follow){if(!navigator.geolocation){toast('Geolocation unavailable');state.follow=false;return;}
  if(!state.walking)toggleWalk(true);
  walk.watchId=navigator.geolocation.watchPosition(p=>updateGpsPosition(p.coords.latitude,p.coords.longitude,p.coords.accuracy,p.coords.heading),()=>toast('GPS permission refused'),{enableHighAccuracy:true,maximumAge:1000,timeout:12000});
  toast('GPS camera on: physically walk, the historical scene follows');}
 else if(walk.watchId!=null){navigator.geolocation.clearWatch(walk.watchId);walk.watchId=null;walk.gpsTarget=null;toast('GPS camera off');updateCameraHud();}}
function setupWalkControls(){const joy=$('joystick'),knob=$('joyKnob');let joyId=null,lookId=null,lastLook=null;
 const setJoy=e=>{const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=(e.clientX-cx)/(r.width/2),dy=(e.clientY-cy)/(r.height/2);const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m;}walk.joy={x:dx,y:dy};knob.style.transform=`translate(calc(-50% + ${dx*34}px),calc(-50% + ${dy*34}px))`;};
 joy.addEventListener('pointerdown',e=>{joyId=e.pointerId;joy.setPointerCapture(joyId);setJoy(e);e.preventDefault();});
 joy.addEventListener('pointermove',e=>{if(e.pointerId===joyId)setJoy(e);});
 const endJoy=e=>{if(e.pointerId===joyId){joyId=null;walk.joy={x:0,y:0};knob.style.transform='translate(-50%,-50%)';}};
 joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);
 const canvas=$('walkCanvas');
 canvas.addEventListener('pointerdown',e=>{lookId=e.pointerId;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(lookId);});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==lookId||!lastLook)return;state.heading=(state.heading+(e.clientX-lastLook.x)*.22+360)%360;state.pitch=C.clamp(state.pitch-(e.clientY-lastLook.y)*.16,-28,32);lastLook={x:e.clientX,y:e.clientY};});
 const endLook=e=>{if(e.pointerId===lookId)lookId=null;};canvas.addEventListener('pointerup',endLook);canvas.addEventListener('pointercancel',endLook);
 addEventListener('keydown',e=>{const tag=(e.target&&e.target.tagName)||'';if(/INPUT|SELECT|TEXTAREA/.test(tag))return;walk.keys[e.key.toLowerCase()]=true;
  if(state.walking&&!state.virtual&&e.key==='ArrowLeft'){setYear(state.year-(e.shiftKey?10:1),false);e.preventDefault();}
  if(state.walking&&!state.virtual&&e.key==='ArrowRight'){setYear(state.year+(e.shiftKey?10:1),false);e.preventDefault();}
  if(state.walking&&['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase()))e.preventDefault();});
 addEventListener('keyup',e=>walk.keys[e.key.toLowerCase()]=false);
 canvas.addEventListener('wheel',e=>{if(!state.walking)return;e.preventDefault();setYear(C.yearFromWheel(state.year,e.deltaY,e.shiftKey),false);},{passive:false});
 const dial=document.querySelector('.dateDial');if(dial)dial.addEventListener('wheel',e=>{if(e.target.id==='yearRange')return;e.preventDefault();setYear(C.yearFromWheel(state.year,e.deltaY,e.shiftKey),false);},{passive:false});
 addEventListener('resize',resizeWalk);}
function resizeWalk(){const c=$('walkCanvas');if(!c)return;const scale=walk.quality==='battery'?.62:walk.quality==='high'?Math.min(devicePixelRatio||1,1.6):Math.min(devicePixelRatio||1,1.15);
 c.width=Math.max(320,Math.floor(innerWidth*scale));c.height=Math.max(240,Math.floor(innerHeight*scale));walk.ctx=c.getContext('2d');walk.mini=$('minimap').getContext('2d');}
function updatePerf(){const el=$('perfHud');if(!el)return;el.textContent=`${Math.round(walk.fps)} fps · ${walk.quality} · zones ${walk.zones.size}${walk.loading?' · streaming…':''}`;}
function stepWalk(dt){if(state.follow&&walk.gpsTarget){const dx=walk.gpsTarget.x-state.player.x,dy=walk.gpsTarget.y-state.player.y,d=Math.hypot(dx,dy);if(d>.15){const k=Math.min(1,dt*3.2);state.player.x+=dx*k;state.player.y+=dy*k;if(walk.frame%30===0){queueZones();updateStreetLabel();}}}
 let fwd=state.virtual?-walk.joy.y:0,strafe=state.virtual?walk.joy.x:0;
 if(state.virtual){if(walk.keys.w||walk.keys.arrowup)fwd+=1;if(walk.keys.s||walk.keys.arrowdown)fwd-=1;if(walk.keys.a)strafe-=1;if(walk.keys.d)strafe+=1;}
 if(state.virtual&&walk.keys.arrowleft)state.heading=(state.heading-70*dt+360)%360;if(state.virtual&&walk.keys.arrowright)state.heading=(state.heading+70*dt)%360;
 const mag=Math.hypot(fwd,strafe);if(mag>.03){fwd/=Math.max(1,mag);strafe/=Math.max(1,mag);const run=walk.keys.shift?2.2:1;const dist=state.speed*run*dt;
  const h=state.heading*Math.PI/180;const dx=(Math.sin(h)*fwd+Math.cos(h)*strafe)*dist,dy=(Math.cos(h)*fwd-Math.sin(h)*strafe)*dist;
  const visible=walk.world.buildings.filter(b=>C.visibleAtYear(b.properties.tags||{},state.year)==='present');
  const next=C.moveWithCollision(state.player,dx,dy,visible);state.player={x:next.x,y:next.y};
  if(Math.hypot(state.player.x,state.player.y)>650){const p=playerLatLon();setPlayerFromLatLon(p.lat,p.lon);state.lat=p.lat;state.lon=p.lon;}
  queueZones();if(walk.frame%45===0){updateStreetLabel();reverseStreet();}}}
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;r=C.clamp(r,0,255);g=C.clamp(g,0,255);b=C.clamp(b,0,255);return `rgb(${r},${g},${b})`;}
function mix(a,b,t){const pa=parseInt(a.slice(1),16),pb=parseInt(b.slice(1),16);const r=Math.round((pa>>16)*(1-t)+(pb>>16)*t),g=Math.round(((pa>>8)&255)*(1-t)+((pb>>8)&255)*t),bl=Math.round((pa&255)*(1-t)+(pb&255)*t);return `rgb(${r},${g},${bl})`;}
function cameraPoint(p,z){const dx=p.x-state.player.x,dy=p.y-state.player.y,h=state.heading*Math.PI/180;
 const forward=dx*Math.sin(h)+dy*Math.cos(h),right=dx*Math.cos(h)-dy*Math.sin(h);return{forward,right,z:(z||0)-1.7};}
function clipCam(poly){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ain=a.forward>.45,bin=b.forward>.45;
 if(ain)out.push(a);if(ain!==bin){const t=(.45-a.forward)/(b.forward-a.forward);out.push({forward:.45,right:a.right+(b.right-a.right)*t,z:a.z+(b.z-a.z)*t});}}return out;}
function drawPoly(ctx,pts3,fill,stroke){const cam=clipCam(pts3.map(p=>cameraPoint(p,p.z||0)));if(cam.length<3)return false;
 const f=ctx.canvas.height*1.05,cx=ctx.canvas.width/2,cy=ctx.canvas.height*.54+state.pitch*ctx.canvas.height/90;
 ctx.beginPath();cam.forEach((p,i)=>{const x=cx+p.right/p.forward*f,y=cy-p.z/p.forward*f;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}return true;}
function drawLine3(ctx,a,b,color,width){const ca=cameraPoint(a,a.z||0),cb=cameraPoint(b,b.z||0);if(ca.forward<.45&&cb.forward<.45)return;
 const clip=(p,q)=>{const t=(.45-p.forward)/(q.forward-p.forward);return{forward:.45,right:p.right+(q.right-p.right)*t,z:p.z+(q.z-p.z)*t};};
 const p=ca.forward<.45?clip(ca,cb):ca,q=cb.forward<.45?clip(cb,ca):cb;const f=ctx.canvas.height*1.05,cx=ctx.canvas.width/2,cy=ctx.canvas.height*.54+state.pitch*ctx.canvas.height/90;
 ctx.beginPath();ctx.moveTo(cx+p.right/p.forward*f,cy-p.z/p.forward*f);ctx.lineTo(cx+q.right/q.forward*f,cy-q.z/q.forward*f);ctx.strokeStyle=color;ctx.lineWidth=width||2;ctx.stroke();}
function centroid(poly){let x=0,y=0;for(const p of poly){x+=p.x;y+=p.y;}return{x:x/poly.length,y:y/poly.length};}
function renderWalk(now){const ctx=walk.ctx;if(!ctx)resizeWalk();if(!walk.ctx)return;const c=walk.ctx.canvas,W=c.width,H=c.height;
 const pal=state.aiPalette||C.paletteForYear(state.year,state.lat,state.lon),details=C.eraDetails(state.year);
 const night=state.time>=20||state.time<6,golden=state.time>=17&&state.time<20;
 const sky=ctx.createLinearGradient(0,0,0,H*.62);sky.addColorStop(0,night?'#0b1026':golden?'#7c5a8a':pal.sky[0]);sky.addColorStop(1,night?'#1e293b':golden?'#f59e0b':pal.sky[1]);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const sunX=W*(.18+(state.time-6)/14*.64),sunY=H*(state.time<12?.34:state.time<18?.24:.42);ctx.fillStyle=night?'#e2e8f0':'#fff7cc';ctx.beginPath();ctx.arc(sunX,sunY,night?18:34,0,7);ctx.fill();
 ctx.fillStyle=state.season==='winter'?'#dbe7ee':mix(pal.tree,'#8a7a5a',.45);ctx.fillRect(0,H*.54,W,H*.46);
 const faces=[];
 const addFace=(pts,fill,stroke,depthBoost)=>{const cen=centroid(pts);const d=Math.hypot(cen.x-state.player.x,cen.y-state.player.y);faces.push({pts,fill,stroke,depth:d+(depthBoost||0)});};
 for(const park of walk.world.parks)addFace(park.local.map(p=>({...p,z:.03})),state.season==='autumn'?'#b7791f':state.season==='winter'?'#cbd5e1':'#4d8f4a',null,30);
 for(const water of walk.world.water)addFace(water.local.map(p=>({...p,z:.05})),'#2f7fb8',null,29);
 for(const road of walk.world.roads){const tags=road.properties.tags||{};const width=tags.highway==='primary'||tags.highway==='secondary'?9:tags.highway==='residential'||tags.highway==='tertiary'?7:tags.highway==='footway'||tags.highway==='path'?2.4:5.5;
  for(let i=0;i<road.local.length-1;i++){const a=road.local[i],b=road.local[i+1],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
   addFace([{x:a.x+nx*(width/2+1.6),y:a.y+ny*(width/2+1.6),z:.04},{x:b.x+nx*(width/2+1.6),y:b.y+ny*(width/2+1.6),z:.04},{x:b.x-nx*(width/2+1.6),y:b.y-ny*(width/2+1.6),z:.04},{x:a.x-nx*(width/2+1.6),y:a.y-ny*(width/2+1.6),z:.04}],pal.sidewalk,null,24);
   addFace([{x:a.x+nx*width/2,y:a.y+ny*width/2,z:.07},{x:b.x+nx*width/2,y:b.y+ny*width/2,z:.07},{x:b.x-nx*width/2,y:b.y-ny*width/2,z:.07},{x:a.x-nx*width/2,y:a.y-ny*width/2,z:.07}],state.year<1900?'#8a7a63':pal.road,null,23);
   if(state.year>=1920&&width>=5)faces.push({line:[{x:a.x,y:a.y,z:.1},{x:b.x,y:b.y,z:.1}],stroke:'rgba(255,255,255,.75)',width:2,depth:Math.hypot((a.x+b.x)/2-state.player.x,(a.y+b.y)/2-state.player.y)+22});}}
 const visibleBuildings=walk.world.buildings.filter(b=>C.visibleAtYear(b.properties.tags||{},state.year)==='present')
  .map(b=>({b,c:centroid(b.local)})).filter(o=>Math.hypot(o.c.x-state.player.x,o.c.y-state.player.y)<720).sort((a,b)=>Math.hypot(b.c.x-state.player.x,b.c.y-state.player.y)-Math.hypot(a.c.x-state.player.x,a.c.y-state.player.y));
 for(const{b,c:cen}of visibleBuildings){const dist=Math.hypot(cen.x-state.player.x,cen.y-state.player.y),lod=C.lodForDistance(dist,walk.quality),h=b.properties.height||7,tags=b.properties.tags||{};
  const seed=Math.abs(Math.round(cen.x*3+cen.y*7));const wall=C.validHex(tags['building:colour'])?tags['building:colour']:pal.wall[seed%pal.wall.length];
  const roof=C.validHex(tags['roof:colour'])?tags['roof:colour']:pal.roof[seed%pal.roof.length];
  addFace(b.local.map(p=>({x:p.x+2.2,y:p.y-1.4,z:.06})),'rgba(15,23,42,.22)',null,20);
  for(let i=0;i<b.local.length;i++){const a=b.local[i],bb=b.local[(i+1)%b.local.length],len=Math.hypot(bb.x-a.x,bb.y-a.y);if(len<1)continue;
   const mid={x:(a.x+bb.x)/2,y:(a.y+bb.y)/2};const facing=(mid.x-cen.x)*(state.player.x-mid.x)+(mid.y-cen.y)*(state.player.y-mid.y);
   const light=C.clamp(.82+facing/(Math.max(1,Math.hypot(mid.x-cen.x,mid.y-cen.y))*Math.max(1,dist))*.35,.55,1.12);
   addFace([{...a,z:0},{...bb,z:0},{...bb,z:h},{...a,z:h}],shade(wall,Math.round((light-1)*70)-8),'rgba(60,45,30,.35)',0);
   if(lod===2&&len>4){const floors=Math.max(1,Math.floor(h/3)),cols=Math.max(1,Math.floor(len/3.2));
    for(let fl=0;fl<floors;fl++)for(let col=0;col<cols;col++){const t0=(col+.28)/cols,t1=(col+.72)/cols,z0=.8+fl*3,z1=Math.min(h-.35,z0+1.55);if(z1<=z0)continue;
     const win=night&&C.seeded(seed+fl*17+col*31)>.45?'#fde68a':state.year<1914?'#334155':'#7dd3fc';
     faces.push({pts:[{x:a.x+(bb.x-a.x)*t0,y:a.y+(bb.y-a.y)*t0,z:z0},{x:a.x+(bb.x-a.x)*t1,y:a.y+(bb.y-a.y)*t1,z:z0},{x:a.x+(bb.x-a.x)*t1,y:a.y+(bb.y-a.y)*t1,z:z1},{x:a.x+(bb.x-a.x)*t0,y:a.y+(bb.y-a.y)*t0,z:z1}],fill:win,stroke:pal.trim,depth:dist-.4});}
    const doorT=.42;faces.push({pts:[{x:a.x+(bb.x-a.x)*doorT,y:a.y+(bb.y-a.y)*doorT,z:0},{x:a.x+(bb.x-a.x)*(doorT+.12),y:a.y+(bb.y-a.y)*(doorT+.12),z:0},{x:a.x+(bb.x-a.x)*(doorT+.12),y:a.y+(bb.y-a.y)*(doorT+.12),z:2.25},{x:a.x+(bb.x-a.x)*doorT,y:a.y+(bb.y-a.y)*doorT,z:2.25}],fill:'#4a3226',stroke:pal.trim,depth:dist-.5});}}
  addFace(b.local.map(p=>({...p,z:h})),roof,'rgba(40,30,25,.45)',-.2);
  if(lod>=1){const ridge=b.local.map(p=>({x:cen.x+(p.x-cen.x)*.72,y:cen.y+(p.y-cen.y)*.72,z:h+Math.min(2.6,h*.18)}));addFace(ridge,shade(roof,18),null,-.3);}}
 const billboards=[];
 const treeColor=state.season==='autumn'?'#c2701e':state.season==='winter'?'#6b7c6a':state.season==='spring'?'#65a84f':pal.tree;
 const treePts=walk.world.trees.length?walk.world.trees.map(t=>t.local):walk.world.parks.flatMap((p,i)=>{const c=centroid(p.local);return[{x:c.x+((i%5)-2)*7,y:c.y+((i%3)-1)*7}];});
 for(const t of treePts.slice(0,260)){const d=Math.hypot(t.x-state.player.x,t.y-state.player.y);if(d<650)billboards.push({kind:'tree',p:t,d,h:5.5,color:treeColor});}
 for(const l of walk.world.lamps.slice(0,180)){const d=Math.hypot(l.local.x-state.player.x,l.local.y-state.player.y);if(d<520)billboards.push({kind:'lamp',p:l.local,d,h:4.6,color:night?'#fde68a':'#334155'});}
 let vehicleCount=0,peopleCount=0;
 for(const road of walk.world.roads){if(vehicleCount>26&&peopleCount>30)break;const tags=road.properties.tags||{};if(!/primary|secondary|tertiary|residential|unclassified/.test(tags.highway||''))continue;
  for(let i=0;i<road.local.length-1;i+=2){const a=road.local[i],b=road.local[i+1],len=Math.hypot(b.x-a.x,b.y-a.y);if(len<18)continue;const seed=Math.abs(Math.round(a.x+a.y+i));
   if(vehicleCount<26&&C.seeded(seed)>.42){const t=(now*.000018*(1+C.seeded(seed+2)) + C.seeded(seed+4))%1;const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};const d=Math.hypot(p.x-state.player.x,p.y-state.player.y);
    if(d<560)billboards.push({kind:'vehicle',p,d,h:details.vehicles==='cart'?2.2:1.55,angle:Math.atan2(b.x-a.x,b.y-a.y),seed});vehicleCount++;}
   if(peopleCount<30&&C.seeded(seed+9)>.5){const t=(now*.000012+C.seeded(seed+11))%1;const p={x:a.x+(b.x-a.x)*t+3,y:a.y+(b.y-a.y)*t+2};const d=Math.hypot(p.x-state.player.x,p.y-state.player.y);
    if(d<420)billboards.push({kind:'person',p,d,h:1.72,seed});peopleCount++;}}}
 faces.sort((a,b)=>b.depth-a.depth);
 for(const f of faces){if(f.line)drawLine3(ctx,f.line[0],f.line[1],f.stroke,f.width);else drawPoly(ctx,f.pts,f.fill,f.stroke);}
 billboards.sort((a,b)=>b.d-a.d);
 for(const o of billboards)drawBillboard(ctx,o,pal,details,night);
 const fog=ctx.createLinearGradient(0,H*.35,0,H);fog.addColorStop(0,'rgba(255,255,255,0)');fog.addColorStop(1,night?'rgba(15,23,42,.28)':'rgba(255,255,255,.16)');ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);
 if(effectiveStyle()==='mono'){ctx.globalCompositeOperation='saturation';ctx.fillStyle='gray';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over';}
 if(effectiveStyle()==='sepia'){ctx.fillStyle='rgba(146,96,42,.22)';ctx.fillRect(0,0,W,H);}
 drawMinimap();}
function drawBillboard(ctx,o,pal,details,night){const base=cameraPoint(o.p,0),top=cameraPoint(o.p,o.h);if(base.forward<1)return;const f=ctx.canvas.height*1.05,cx=ctx.canvas.width/2,cy=ctx.canvas.height*.54+state.pitch*ctx.canvas.height/90;
 const x=cx+base.right/base.forward*f,y=cy-base.z/base.forward*f,ty=cy-top.z/top.forward*f,s=Math.max(2,(y-ty));
 if(x<-s*2||x>ctx.canvas.width+s*2)return;
 if(o.kind==='tree'){ctx.strokeStyle='#5b4232';ctx.lineWidth=Math.max(2,s*.07);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,ty+s*.35);ctx.stroke();ctx.fillStyle=o.color;for(const[dx,dy,r]of[[0,.18,.34],[-.22,.34,.26],[.22,.34,.26]]){ctx.beginPath();ctx.arc(x+dx*s,ty+dy*s,r*s,0,7);ctx.fill();}}
 else if(o.kind==='lamp'){ctx.strokeStyle='#263244';ctx.lineWidth=Math.max(2,s*.05);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,ty);ctx.stroke();ctx.fillStyle=o.color;ctx.beginPath();ctx.arc(x,ty,Math.max(3,s*.09),0,7);ctx.fill();if(night){ctx.fillStyle='rgba(253,230,138,.18)';ctx.beginPath();ctx.arc(x,ty,s*.42,0,7);ctx.fill();}}
 else if(o.kind==='person'){const bob=Math.sin(performance.now()*.008+o.seed)*s*.025;ctx.strokeStyle=state.year<1914?'#2f2a33':'#1e3a5f';ctx.lineWidth=Math.max(2,s*.09);ctx.beginPath();ctx.moveTo(x,ty+s*.28+bob);ctx.lineTo(x,y-s*.42);ctx.moveTo(x,y-s*.42);ctx.lineTo(x-s*.16,y);ctx.moveTo(x,y-s*.42);ctx.lineTo(x+s*.16,y);ctx.stroke();ctx.fillStyle='#e7b58f';ctx.beginPath();ctx.arc(x,ty+s*.16+bob,Math.max(2,s*.13),0,7);ctx.fill();if(state.year<1950){ctx.fillStyle='#1f2937';ctx.fillRect(x-s*.18,ty+s*.02+bob,s*.36,s*.07);}}
 else if(o.kind==='vehicle'){const w=s*(details.vehicles==='cart'?1.5:2.15),h=s*.72;ctx.fillStyle='rgba(15,23,42,.25)';ctx.beginPath();ctx.ellipse(x,y,w*.55,s*.12,0,0,7);ctx.fill();
  const colors=state.year<1960?['#31556b','#5b2f2f','#263244','#6b7250']:state.year<2005?['#7a2e2e','#31556b','#c0c6cc','#2f5d3a']:['#2563eb','#e5e7eb','#111827','#dc2626','#94a3b8'];
  ctx.fillStyle=details.vehicles==='cart'?'#6b4a35':colors[o.seed%colors.length];ctx.beginPath();ctx.roundRect(x-w/2,y-h,w,h*.62,Math.max(3,s*.12));ctx.fill();
  ctx.fillStyle=details.vehicles==='cart'?'#8a6a4a':'#bfe3f5';ctx.beginPath();ctx.roundRect(x-w*.31,y-h*1.28,w*.62,h*.58,Math.max(3,s*.14));ctx.fill();
  ctx.fillStyle='#111827';for(const dx of[-w*.34,w*.34]){ctx.beginPath();ctx.arc(x+dx,y-s*.08,Math.max(2,s*.15),0,7);ctx.fill();}
  if(night){ctx.fillStyle='rgba(253,230,138,.75)';ctx.beginPath();ctx.arc(x-w*.42,y-h*.45,Math.max(2,s*.07),0,7);ctx.arc(x+w*.42,y-h*.45,Math.max(2,s*.07),0,7);ctx.fill();}}}
function drawMinimap(){const ctx=walk.mini;if(!ctx)return;const S=150;ctx.clearRect(0,0,S,S);ctx.fillStyle='rgba(7,17,31,.88)';ctx.beginPath();ctx.arc(75,75,73,0,7);ctx.fill();ctx.save();ctx.beginPath();ctx.arc(75,75,71,0,7);ctx.clip();
 const scale=.32,rot=-state.heading*Math.PI/180;const mapPt=p=>{const dx=(p.x-state.player.x)*scale,dy=(p.y-state.player.y)*scale;return{x:75+dx*Math.cos(rot)-dy*Math.sin(rot),y:75-(dx*Math.sin(rot)+dy*Math.cos(rot))};};
 ctx.strokeStyle='rgba(248,250,252,.8)';ctx.lineWidth=3;for(const r of walk.world.roads){ctx.beginPath();r.local.forEach((p,i)=>{const q=mapPt(p);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});ctx.stroke();}
 ctx.fillStyle='rgba(231,201,169,.9)';for(const b of walk.world.buildings.slice(0,500)){const c=centroid(b.local),q=mapPt(c);ctx.fillRect(q.x-2,q.y-2,4,4);}
 ctx.fillStyle='#38bdf8';ctx.beginPath();ctx.moveTo(75,58);ctx.lineTo(66,86);ctx.lineTo(84,86);ctx.closePath();ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 13px system-ui';ctx.fillText('N',70,18);ctx.restore();}
function walkLoop(now){if(!state.walking)return;const dt=Math.min(.05,(now-walk.last)/1000||.016);walk.last=now;walk.frame++;
 walk.fps=walk.fps*.92+(1/Math.max(dt,.001))*.08;
 if(state.quality==='auto'){const q=walk.fps<28?'battery':walk.fps<48?'balanced':'high';if(q!==walk.quality&&walk.frame>90){walk.quality=q;resizeWalk();}}
 else walk.quality=state.quality;
 stepWalk(dt);renderWalk(now);if(walk.frame%20===0){updatePerf();updateStreetLabel();}
 walk.raf=requestAnimationFrame(walkLoop);}

/* ===== Camera-first entry: not a game ===== */
function enterCameraAtPlace(){document.body.classList.remove('show-search');const overlay=$('launchOverlay');if(overlay)overlay.hidden=true;
 if(!state.walking)toggleWalk(true);setPlayerFromLatLon(state.lat,state.lon);queueZones();load3D(false);updateCameraHud();}
async function startHistoricalCamera(useGps){const overlay=$('launchOverlay');if(overlay)overlay.hidden=true;
 await requestFullscreenLandscape();
 if(!state.walking)toggleWalk(true);
 if(useGps){if(!state.follow)toggleFollow();}
 else{setPlayerFromLatLon(state.lat,state.lon);queueZones();load3D(false);findPhotos();}
 if(!state.gyro)toggleGyro();
 updateCameraHud();status(useGps?'Historical camera live: GPS anchors where you stand. Turn the phone, walk physically, change the date.':'Historical camera preview: search a place or reopen and allow GPS for where you stand.');}
function toggleVirtualWalk(){state.virtual=!state.virtual;document.body.classList.toggle('virtual-walk',state.virtual);
 const joy=$('joystick');if(joy)joy.setAttribute('aria-hidden',String(!state.virtual));
 $('virtualWalkBtn').textContent=state.virtual?'🎥':'🚶';toast(state.virtual?'Secondary virtual walk on':'Camera mode: physically walk with GPS');}
function toggleRecord(){const btn=$('cameraRecordBtn');
 if(state.recording&&walk.recorder){walk.recorder.stop();return;}
 const canvas=$('walkCanvas');if(!canvas||!canvas.captureStream||typeof MediaRecorder==='undefined'){toast('Video recording is not supported by this browser; photo still works');return;}
 try{const stream=canvas.captureStream(30);const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))||'';
  walk.recordChunks=[];walk.recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
  walk.recorder.ondataavailable=e=>{if(e.data&&e.data.size)walk.recordChunks.push(e.data);};
  walk.recorder.onstop=()=>{state.recording=false;btn.classList.remove('recording');btn.textContent='⏺';
   const blob=new Blob(walk.recordChunks,{type:walk.recorder.mimeType||'video/webm'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=C.captureFilename(state.year,state.name,'webm');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Historical camera video saved');};
  walk.recorder.start(500);state.recording=true;btn.classList.add('recording');btn.textContent='⏹';toast('Recording historical camera… tap again to save');
 }catch(e){toast('Video recording blocked by this browser');}}
/* Direct camera preview behind the one-tap permission card. */
setTimeout(()=>{if(!state.walking)toggleWalk(true);updateCameraHud();},0);
