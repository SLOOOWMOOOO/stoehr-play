(() => {
  const get = id => document.getElementById(id);
  const power = get('power'), operator = get('operator'), feedback = get('feedback');
  let map, markers, position, sites, loading = false;
  const normalize = s => s.trim().toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');

  function describe(site) {
    return site.ports.filter(([kw])=>kw>=+power.value)
      .map(([kw,n]) => n+' × '+(kw ? kw.toLocaleString('de-DE')+' kW' : 'kW unbekannt')).join(' · ');
  }

  function details(site) {
    const box = document.createElement('div');
    box.className = 'destination';
    const coords = site.point.lat + ',' + site.point.lng;
    const label = document.createElement('b');
    label.textContent = site.name;
    const location = document.createElement('div');
    location.textContent = coords;
    const route = document.createElement('a');
    route.href = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(coords);
    route.target = '_blank';
    route.rel = 'noopener';
    route.textContent = 'Route in Google Maps ↗';
    box.append(label, describe(site), location, route);
    if (navigator.share) {
      const share = document.createElement('button');
      share.textContent = 'Ziel teilen';
      share.onclick = async () => {
        try {
          await navigator.share({url:'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coords)});
        } catch (error) {
          if (error.name !== 'AbortError') feedback.textContent = 'Teilen nicht möglich. Öffne die Route in Google Maps.';
        }
      };
      box.append(share);
    }
    return box;
  }

  function select(site) {
    map.setView(site.point, Math.max(16, map.getZoom()), {animate:false});
    L.popup().setLatLng(site.point).setContent(details(site)).openOn(map);
    get('map').scrollIntoView({block:'center'});
  }

  function render() {
    if (!sites || !get('map').offsetWidth) return;
    markers.clearLayers();
    const brand = operator.value, min = +power.value;
    const bounds = map.getBounds(), center = map.getCenter(), groups = new Map(), visible = [];
    let count = 0;
    for (const site of sites) {
      if (brand && site.brand !== brand) continue;
      if (site.kw < min || !bounds.contains(site.point)) continue;
      for (const [kw,n] of site.ports) if (kw >= min) count += n;
      site.distance = center.distanceTo(site.point);
      visible.push(site);
      const p = map.latLngToContainerPoint(site.point);
      const key = Math.floor(p.x/64)+':'+Math.floor(p.y/56);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(site);
    }
    for (const group of groups.values()) {
      const many = group.length > 1, first = group[0];
      const icon = L.divIcon({className:'charge-pin'+(many?' cluster':''),
        iconSize:[48,38], html:many ? group.length : first.kw || '?'});
      const point = many ? L.latLngBounds(group.map(s=>s.point)).getCenter() : first.point;
      L.marker(point, {icon, title:many ? group.length+' Standorte' : first.name+' · '+describe(first)})
        .addTo(markers).on('click', () => {
          if (many && map.getZoom() < 19) map.setView(point, Math.min(19,map.getZoom()+2));
          else if (many) {
            const box = document.createElement('div');
            group.forEach(site => box.append(details(site)));
            L.popup({maxHeight:180}).setLatLng(point).setContent(box).openOn(map);
          } else select(first);
        });
    }
    get('total').textContent = count ? count.toLocaleString('de-DE')+' Ladepunkte im Bild' : 'Keine Treffer · Filter ändern oder herauszoomen';
    const results = get('results');
    results.replaceChildren();
    visible.sort((a,b)=>a.distance-b.distance).slice(0,30).forEach(site => {
      const row = document.createElement('button'), title = document.createElement('b');
      title.textContent = site.name;
      row.append(title, describe(site)+' · '+(site.distance/1000).toLocaleString('de-DE',{maximumFractionDigits:1})+' km zur Mitte');
      row.onclick = () => select(site);
      results.append(row);
    });
    results.scrollTop = 0;
  }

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
    map.closePopup().fitBounds(L.latLngBounds(matches.map(s=>s.point)),{padding:[28,28],maxZoom:15});
  };
  get('locate').onclick = () => {
    const failed = () => feedback.textContent = 'Standort nicht verfügbar. Suche nach Ort oder PLZ.';
    if (!navigator.geolocation) return failed();
    feedback.textContent = 'Standort wird ermittelt …';
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (!get('map').offsetWidth) return;
      feedback.textContent = '';
      const point = [coords.latitude, coords.longitude];
      if (position) position.remove();
      position = L.circleMarker(point,{radius:9,color:'#fff',fillColor:'#1474dc',fillOpacity:1}).addTo(map);
      map.closePopup().setView(point,14);
    }, failed, {timeout:10000});
  };
  power.onchange = operator.onchange = () => {map.closePopup(); render()};
  window.openChargingMap = async () => {
    if (!map) {
      map = L.map('map',{minZoom:5,maxZoom:19, attributionControl:false}).setView([51.1,10.4],6);
      L.control.attribution({prefix:false, position:'topright'}).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
        attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);
      markers = L.layerGroup().addTo(map);
      map.on('moveend', render);
      [11,22,50,100,150,250,300,350,400].forEach(n=>power.add(new Option('Ab '+n+' kW',n)));
    }
    map.invalidateSize();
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
        point:L.latLng(lat,lng), zip, city:normalize(city), brand, ports, kw:ports[0][0],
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
