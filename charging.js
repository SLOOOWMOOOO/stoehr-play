(() => {
  const get = id => document.getElementById(id);
  const power = get('power'), operator = get('operator'), feedback = get('feedback');
  let map, markers, position, sites, loading = false;
  const normalize = s => s.trim().toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');

  const speedClass = kw => kw < 50 ? 0 : kw <= 150 ? 1 : 2;
  const zoomMinimum = () => map.getZoom() <= 11 ? 50 : 0;
  const minimum = () => Math.max(+power.value, zoomMinimum());
  const portLabel = ([kw,n]) => n+' × '+(kw ? kw.toLocaleString('de-DE')+' kW' : 'kW unbekannt');

  function ratings(site) {
    const list = document.createElement('span');
    list.className = 'ratings';
    for (const port of site.ports) {
      if (port[0] < minimum()) continue;
      const item = document.createElement('span');
      item.style.setProperty('--rating', ['var(--slow)','var(--fast)','var(--ultra)'][speedClass(port[0])]);
      item.textContent = portLabel(port);
      list.append(item);
    }
    return list;
  }

  const favoriteButton = get('favorites'), locate = get('locate'), geoStatus = get('geo-status');
  const storageKey = 'sp-charge-favorites';
  let saved = new Set(), onlySaved = false, watch = null, following = true;
  try { saved = new Set(JSON.parse(localStorage.getItem(storageKey) || '[]')) } catch {}

  function favoriteControl(site) {
    const button = document.createElement('button');
    function update() {
      const active = saved.has(site.id);
      button.textContent = active ? '★ Entfernen' : '☆ Merken';
      button.setAttribute('aria-pressed',active);
    }
    update();
    button.onclick = () => {
      if (saved.has(site.id)) saved.delete(site.id);
      else saved.add(site.id);
      try { localStorage.setItem(storageKey,JSON.stringify([...saved])) }
      catch { feedback.textContent = 'Favoriten sind nur bis zum Neuladen verfügbar.' }
      update();
      render();
    };
    return button;
  }

  function pin(bins, starred) {
    const count = bins.reduce((a,b)=>a+b,0);
    const orange = bins[0]/count*100, blue = (bins[0]+bins[1])/count*100;
    const fill = 'conic-gradient(var(--slow) 0 '+orange+'%,var(--fast) 0 '+blue+'%,var(--ultra) 0)';
    const size = count>999 ? 50 : 40;
    const star = starred ? '<i aria-hidden="true">★</i>' : '';
    return L.divIcon({className:'charge-pin',iconSize:[size,size],
      html:'<span style="background:'+fill+'">'+count+'</span>'+star});
  }

  function routeLink(site) {
    const route = document.createElement('a');
    route.href = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(site.id);
    route.target = '_blank';
    route.rel = 'noopener';
    route.textContent = 'Route ↗';
    route.title = 'Navigation in Google Maps';
    return route;
  }

  function details(site) {
    const box = document.createElement('div');
    box.className = 'destination';
    const label = document.createElement('b');
    label.textContent = site.name;
    const actions = document.createElement('div');
    actions.className = 'map-actions';
    actions.append(routeLink(site),favoriteControl(site));
    const coords = site.id;
    box.append(label, ratings(site), actions);
    if (navigator.share) {
      const share = document.createElement('button');
      share.textContent = 'Teilen';
      share.onclick = async () => {
        try {
          await navigator.share({url:'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coords)});
        } catch (error) {
          if (error.name !== 'AbortError') feedback.textContent = 'Teilen nicht möglich. Öffne die Route in Google Maps.';
        }
      };
      actions.append(share);
    }
    return box;
  }

  function select(site) {
    follow(false);
    map.setView(site.point, Math.max(16, map.getZoom()), {animate:false});
    L.popup({minWidth:Math.min(230,map.getSize().x-64),maxWidth:245}).setLatLng(site.point).setContent(details(site)).openOn(map);
    get('map').scrollIntoView({block:'center'});
  }

  // Merge nearby marker centers across grid boundaries so their labels stay readable.
  function separateMarkers(groups) {
    const placed = [];
    for (const group of groups.values()) {
      group.point = L.latLngBounds(group.sites.map(s=>s.point)).getCenter();
      group.pixel = map.latLngToContainerPoint(group.point);
      const near = placed.find(other=>other.pixel.distanceTo(group.pixel)<48);
      if (!near) placed.push(group);
      else {
        near.sites.push(...group.sites);
        near.starred ||= group.starred;
        group.bins.forEach((value,i)=>near.bins[i]+=value);
      }
    }
    return placed;
  }

  function addMarker(group) {
    const first = group.sites[0], many = group.sites.length > 1;
    const point = group.point;
    const title = many ? group.sites.length+' Standorte' : first.name+' · '+first.ports.filter(([kw])=>kw>=minimum()).map(portLabel).join(' · ');
    L.marker(point, {icon:pin(group.bins,group.starred),title,alt:title,zIndexOffset:group.starred?800:0})
      .addTo(markers).on('click', () => {
        follow(false);
        if (!many) return select(first);
        if (map.getZoom()<19) {
          const bounds = L.latLngBounds(group.sites.map(s=>s.point));
          return map.setView(bounds.getCenter(),Math.min(19,map.getZoom()+2));
        }
        const box = document.createElement('div');
        group.sites.forEach(site=>box.append(details(site)));
        L.popup({minWidth:Math.min(230,map.getSize().x-64),maxHeight:165}).setLatLng(point).setContent(box).openOn(map);
      });
  }

  function render() {
    if (!sites || !get('map').offsetWidth) return;
    markers.clearLayers();
    const brand = operator.value, min = minimum();
    get('zoom-note').hidden = min <= +power.value;
    const bounds = map.getBounds(), center = map.getCenter(), groups = new Map(), locations = new Map();
    let count = 0;
    for (const site of sites) {
      const starred = saved.has(site.id);
      if (onlySaved && !starred) continue;
      if (brand && site.brand !== brand || site.kw < min) continue;
      const inView = bounds.contains(site.point);
      if (!inView && !onlySaved) continue;
      // Combine operators at identical coordinates after applying the operator filter.
      const existing = locations.get(site.id);
      if (existing) {
        existing.name = site.zip+' '+site.cityLabel;
        const totals = new Map(existing.ports);
        for (const [kw,n] of site.ports) totals.set(kw,(totals.get(kw)||0)+n);
        existing.ports = [...totals].sort((a,b)=>b[0]-a[0]);
      } else locations.set(site.id,{...site,distance:center.distanceTo(site.point)});

      if (!inView) continue;
      const p = map.latLngToContainerPoint(site.point);
      const key = Math.floor(p.x/68)+':'+Math.floor(p.y/68);
      if (!groups.has(key)) groups.set(key,{sites:[], bins:[0,0,0], starred:false});
      const group = groups.get(key);
      if (!existing) group.sites.push(locations.get(site.id));
      group.starred ||= starred;
      for (const [kw,n] of site.ports) {
        if (kw < min) continue;
        group.bins[speedClass(kw)] += n;
        count += n;
      }
    }
    for (const group of separateMarkers(groups)) addMarker(group);
    const visible = [...locations.values()];
    get('total').textContent = onlySaved
      ? (visible.length ? '★ Favoriten ('+visible.length+')' : saved.size ? 'Keine Favoriten für diese Filter' : 'Tippe am Standort auf ☆ Merken')
      : count ? count.toLocaleString('de-DE')+' Ladepunkte im Bild' : 'Keine Treffer · Filter ändern oder herauszoomen';
    const results = get('results');
    results.replaceChildren();
    visible.sort((a,b)=>a.distance-b.distance).slice(0,onlySaved?visible.length:30).forEach(site => {
      const row = document.createElement('div'), info = document.createElement('button');
      const title = document.createElement('b'), distance = document.createElement('small');
      row.className = 'site-row';
      title.textContent = (saved.has(site.id)?'★ ':'')+site.name;
      distance.textContent = (site.distance/1000).toLocaleString('de-DE',{maximumFractionDigits:1})+' km zur Mitte';
      info.append(title, ratings(site), distance);
      info.onclick = () => select(site);
      row.append(info,routeLink(site));
      results.append(row);
    });
    results.scrollTop = 0;
  }

  favoriteButton.onclick = () => {
    onlySaved = !onlySaved;
    favoriteButton.setAttribute('aria-pressed',onlySaved);
    map.closePopup();
    if (onlySaved && sites) {
      const points = sites.filter(s=>saved.has(s.id)).map(s=>s.point);
      if (points.length) {
        follow(false);
        power.value = '0';
        operator.value = '';
        map.fitBounds(L.latLngBounds(points),{maxZoom:16,padding:[40,40],animate:false});
      }
    }
    render();
  };

  get('filters').onsubmit = event => {
    event.preventDefault();
    if (!sites) return;
    const query = normalize(get('place').value);
    const matches = sites.filter(s => s.city === query || s.zip === query);
    if (!matches.length && query) {
      for (const s of sites) if (s.city.startsWith(query) || s.zip.startsWith(query)) matches.push(s);
    }
    if (!matches.length) {
      feedback.textContent = 'Kein Ort im Register gefunden. Probiere eine PLZ.';
      return;
    }
    feedback.textContent = '';
    follow(false);
    if (onlySaved) favoriteButton.click();
    map.closePopup().fitBounds(L.latLngBounds(matches.map(s=>s.point)),{padding:[28,28],maxZoom:15});
  };
  function follow(active) {
    following = active;
    locate.setAttribute('aria-pressed',active);
  }

  window.closeChargingMap = () => {
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    watch = null;
    if (position) position.remove();
    position = null;
    geoStatus.textContent = '';
  };

  function track() {
    if (watch !== null || document.hidden || !get('map').offsetWidth) return;
    const failed = error => {
      if (error.code === 1) window.closeChargingMap();
      else if (position) {
        geoStatus.textContent = 'Kein aktuelles GPS-Signal. Letzte bekannte Position wird angezeigt.';
        position.getElement()?.classList.add('stale');
        return;
      }
      geoStatus.textContent = 'Standort nicht verfügbar. Freigabe prüfen oder Ort suchen.';
      locate.setAttribute('aria-pressed',false);
      if (position) position.remove();
      position = null;
    };
    if (!navigator.geolocation) return failed({code:1});
    follow(following);
    watch = navigator.geolocation.watchPosition(({coords})=>{
      if (watch === null || !get('map').offsetWidth) return;
      geoStatus.textContent = '';
      const point = L.latLng(coords.latitude,coords.longitude);
      const first = !position;
      if (first) {
        const icon = L.divIcon({className:'live-dot',iconSize:[20,20]});
        position = L.marker(point,{icon,interactive:false,keyboard:false,zIndexOffset:3000,alt:'Mein Standort'}).addTo(map);
      } else {
        position.getElement()?.classList.remove('stale');
        position.setLatLng(point);
      }
      if (following) {
        follow(true);
        if (first) map.setView(point,Math.max(14,map.getZoom()),{animate:false});
        else if (map.latLngToContainerPoint(point).distanceTo(map.getSize().divideBy(2))>36)
          map.panTo(point,{animate:false});
      }
    },failed,{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  }

  locate.onclick = () => {
    follow(true);
    map.closePopup();
    if (position) map.setView(position.getLatLng(),Math.max(14,map.getZoom()));
    else {
      window.closeChargingMap();
      geoStatus.textContent = 'Standort wird ermittelt …';
      track();
    }
  };
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) window.closeChargingMap();
    else if (map) track();
  });
  power.onchange = operator.onchange = () => {map.closePopup(); render()};
  window.openChargingMap = async () => {
    if (!map) {
      map = L.map('map',{minZoom:5,maxZoom:19, attributionControl:false}).setView([51.1,10.4],6);
      L.control.attribution({prefix:false, position:'topright'}).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
        attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);
      markers = L.layerGroup().addTo(map);
      map.on('zoomstart',()=>map.closePopup());
      map.on('moveend', render);
      map.on('dragstart',()=>follow(false));
      [11,22,50,100,150,250,300,350,400].forEach(n=>power.add(new Option('Ab '+n+' kW',n)));
    }
    map.invalidateSize();
    track();
    if (sites) return render();
    if (loading) return;
    loading = true;
    get('filters').querySelector('[type=submit]').disabled = true;
    feedback.textContent = 'Ladepunkte werden geladen …';
    try {
      const response = await fetch('stations.json');
      if (!response.ok) throw Error();
      const data = await response.json();
      sites = data.sites.map(([lat,lng,zip,city,brand,ports])=>({
        id:lat+','+lng, point:L.latLng(lat,lng), zip, cityLabel:city, city:normalize(city), brand, ports, kw:ports[0][0],
        name:(brand==='Weitere'?'':brand+' · ')+zip+' '+city
      }));
      [...new Set(sites.map(s=>s.brand))].sort().forEach(b=>operator.add(new Option(b)));
      get('asof').textContent = '· Stand '+data.date;
      if (feedback.textContent.startsWith('Ladepunkte')) feedback.textContent = '';
      render();
    } catch {
      feedback.textContent = 'Register nicht verfügbar. ';
      const retry = document.createElement('button');
      retry.textContent = 'Erneut versuchen';
      retry.onclick = window.openChargingMap;
      feedback.append(retry);
    } finally { loading = false; get('filters').querySelector('[type=submit]').disabled = false }
  };
})();
