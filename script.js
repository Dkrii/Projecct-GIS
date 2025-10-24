const center = [-6.845064565295331, 106.7611640606691];
const map = L.map('mainMap', {
  center: center,
  zoom: 14,
  zoomControl: true,
});

const statusEl = document.getElementById('status');

// Statistics counters
let stats = { total: 0, points: 0, lines: 0, polygons: 0 };

// ============================================
// BASE MAPS
// ============================================
const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors',
  maxZoom: 19,
});

const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: '© Esri',
  maxZoom: 19,
});

osmLayer.addTo(map);

// ============================================
// OVERLAY LAYERS
// ============================================
const markersLayer = L.layerGroup().addTo(map);
const linesLayer = L.layerGroup().addTo(map);
const polygonsLayer = L.layerGroup().addTo(map);

// ============================================
// CUSTOM ICONS BASED ON CATEGORY
// ============================================
const iconTypes = {
  home: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  health: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  school: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  warning: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
  shop: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-violet.png',
  emergency: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-yellow.png',
  default: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-grey.png',
};

function createIcon(type) {
  return L.icon({
    iconUrl: iconTypes[type] || iconTypes.default,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });
}

// Detect category from name
function detectCategory(name) {
  const n = name.toLowerCase();
  if (n.includes('home') || n.includes('rumah') || n.includes('house')) return 'home';
  if (n.includes('puskesmas') || n.includes('klinik') || n.includes('hospital')) return 'health';
  if (n.includes('sekolah') || n.includes('school') || n.includes('universitas')) return 'school';
  if (n.includes('longsor') || n.includes('bahaya') || n.includes('warning')) return 'warning';
  if (n.includes('toko') || n.includes('warung') || n.includes('mall')) return 'shop';
  if (n.includes('evakuasi') || n.includes('shelter') || n.includes('aman')) return 'emergency';
  return 'default';
}

// ============================================
// CREATE RICH HTML POPUP
// ============================================
function createPopupContent(feature) {
  const props = feature.properties;
  const name = props.name || props.Name || 'Unnamed Location';
  const type = feature.geometry.type;
  const category = detectCategory(name);

  // Determine risk level based on name
  let riskLevel = 'low';
  let riskText = 'Aman';
  if (name.toLowerCase().includes('rawan')) {
    if (name.toLowerCase().includes('sedang')) {
      riskLevel = 'medium';
      riskText = 'Rawan Sedang';
    } else {
      riskLevel = 'high';
      riskText = 'Rawan';
    }
  }

  let html = `<div class="custom-popup">`;
  html += `<div class="popup-header">📍 ${name}</div>`;
  html += `<div class="popup-content">`;

  // Type row
  html += `<div class="popup-row">`;
  html += `<span class="popup-label">Tipe:</span>`;
  html += `<span class="popup-value">${type === 'Point' ? '📌 Marker' : type === 'LineString' ? '🛣️ Jalur' : '🏘️ Area'}</span>`;
  html += `</div>`;

  // Category row
  html += `<div class="popup-row">`;
  html += `<span class="popup-label">Kategori:</span>`;
  html += `<span class="popup-value">${getCategoryLabel(category)}</span>`;
  html += `</div>`;

  // Risk level for Points and Polygons
  if (type !== 'LineString') {
    html += `<div class="popup-row">`;
    html += `<span class="popup-label">Risiko:</span>`;
    html += `<span class="popup-value"><span class="risk-badge risk-${riskLevel}">${riskText}</span></span>`;
    html += `</div>`;
  }

  // Coordinates
  if (type === 'Point') {
    const coords = feature.geometry.coordinates;
    html += `<div class="popup-row">`;
    html += `<span class="popup-label">Koordinat:</span>`;
    html += `<span class="popup-value">${coords[1].toFixed(6)}, ${coords[0].toFixed(6)}</span>`;
    html += `</div>`;
  }

  // Description if exists
  if (props.description) {
    html += `<div class="popup-row">`;
    html += `<span class="popup-label">Info:</span>`;
    html += `<span class="popup-value">${props.description}</span>`;
    html += `</div>`;
  }

  html += `</div>`;
  html += `<div class="popup-footer">🗺️ Data from GeoJSON | Klik & drag untuk pan</div>`;
  html += `</div>`;

  return html;
}

function getCategoryLabel(category) {
  const labels = {
    home: '🏠 Residential',
    health: '🏥 Kesehatan',
    school: '🏫 Pendidikan',
    warning: '⚠️ Area Bahaya',
    shop: '🏪 Komersial',
    emergency: '🚨 Evakuasi',
    default: '📍 Umum',
  };
  return labels[category] || labels.default;
}

// ============================================
// LOAD GEOJSON WITH INTERACTIVITY
// ============================================

// Fetch GeoJSON data
fetch('map.geojson')
  .then((response) => response.json())
  .then((geojsonData) => {
    // Process GeoJSON
    L.geoJSON(geojsonData, {
      pointToLayer: function (feature, latlng) {
        const name = feature.properties.name || feature.properties.Name || 'Unnamed';
        const category = detectCategory(name);
        const marker = L.marker(latlng, { icon: createIcon(category) });

        // Tooltip (hover effect)
        marker.bindTooltip(`📍 ${name}`, {
          permanent: false,
          direction: 'top',
          offset: [0, -35],
        });

        // Popup (click effect)
        marker.bindPopup(createPopupContent(feature), {
          maxWidth: 350,
          className: 'custom-popup-wrapper',
        });

        // Event handlers
        marker.on('mouseover', function () {
          this.openTooltip();
        });

        marker.on('click', function () {
          console.log('Marker clicked:', name);
        });

        marker.addTo(markersLayer);
        stats.points++;
        return marker;
      },

      style: function (feature) {
        const type = feature.geometry.type;
        const name = feature.properties.name || feature.properties.Name || '';
        let color;

        if (type === 'Polygon') {
          if (name.toLowerCase().includes('rawan')) {
            if (name.toLowerCase().includes('sedang')) {
              color = '#ffaa00'; // Orange for "Rawan Sedang"
            } else {
              color = '#ff4444'; // Red for "Rawan"
            }
          } else if (name.toLowerCase().includes('aman')) {
            color = '#22c55e'; // Green for "Aman"
          } else {
            color = '#667eea'; // Default blue
          }

          return {
            color: color,
            fillColor: color,
            fillOpacity: 0.3,
            weight: 2,
            opacity: 0.8,
          };
        } else if (type === 'LineString') {
          return {
            color: '#FF4444',
            weight: 4,
            opacity: 0.8,
            lineCap: 'round',
            lineJoin: 'round',
          };
        }
      },

      onEachFeature: function (feature, layer) {
        const name = feature.properties.name || feature.properties.Name || 'Unnamed';
        const type = feature.geometry.type;

        // Tooltip for all features
        layer.bindTooltip(`${type === 'LineString' ? '🛣️' : '🏘️'} ${name}`, {
          permanent: false,
          direction: 'center',
          className: 'custom-tooltip',
        });

        // Popup for all features
        layer.bindPopup(createPopupContent(feature), {
          maxWidth: 350,
        });

        // Hover effects
        layer.on('mouseover', function (e) {
          const layer = e.target;
          if (type === 'LineString') {
            layer.setStyle({ weight: 6, opacity: 1 });
          } else if (type === 'Polygon') {
            layer.setStyle({ fillOpacity: 0.5, weight: 3 });
          }
          layer.openTooltip();
        });

        layer.on('mouseout', function (e) {
          const layer = e.target;
          if (type === 'LineString') {
            layer.setStyle({ weight: 4, opacity: 0.8 });
          } else if (type === 'Polygon') {
            layer.setStyle({ fillOpacity: 0.3, weight: 2 });
          }
        });

        layer.on('click', function () {
          console.log('Feature clicked:', name, 'Type:', type);
        });

        // Add to appropriate layer
        if (type === 'LineString') {
          layer.addTo(linesLayer);
          stats.lines++;
        } else if (type === 'Polygon') {
          layer.addTo(polygonsLayer);
          stats.polygons++;
        }

        stats.total++;
      },
    });

    // Update statistics
    document.getElementById('stat-total').textContent = stats.total;
    document.getElementById('stat-points').textContent = stats.points;
    document.getElementById('stat-lines').textContent = stats.lines;
    document.getElementById('stat-polygons').textContent = stats.polygons;

    // Auto-fit bounds
    const bounds = L.geoJSON(geojsonData).getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }

    // Status update
    statusEl.className = 'status success';
    statusEl.innerHTML = '✅ Peta Interaktif Siap! Hover & Klik untuk eksplorasi';
    setTimeout(() => {
      statusEl.style.display = 'none';
    }, 4000);
  })
  .catch((error) => {
    console.error('Error loading GeoJSON:', error);
    statusEl.className = 'status error';
    statusEl.innerHTML = '❌ Error loading map data';
  });

// ============================================
// LAYER CONTROL
// ============================================
const baseMaps = {
  '🗺️ OpenStreetMap': osmLayer,
  '🛰️ Satelit': satelliteLayer,
};

const overlayMaps = {
  '📍 Markers (Points)': markersLayer,
  '🛣️ Jalur (Lines)': linesLayer,
  '🏘️ Wilayah (Polygons)': polygonsLayer,
};

L.control
  .layers(baseMaps, overlayMaps, {
    position: 'topright',
    collapsed: false,
  })
  .addTo(map);

// ============================================
// LEGEND
// ============================================
const legend = L.control({ position: 'bottomleft' });

legend.onAdd = function () {
  const div = L.DomUtil.create('div', 'legend');
  div.innerHTML = '<h4>📋 Legend Risiko</h4>';
  div.innerHTML += '<div class="legend-item"><div class="legend-color" style="background: #22c55e;"></div>Aman</div>';
  div.innerHTML += '<div class="legend-item"><div class="legend-color" style="background: #ffaa00;"></div>Rawan Sedang</div>';
  div.innerHTML += '<div class="legend-item"><div class="legend-color" style="background: #ff4444;"></div>Rawan Tinggi</div>';
  div.innerHTML += '<p style="margin-top: 10px; font-size: 11px; color: #666;">💡 Hover untuk tooltip<br>🖱️ Klik untuk detail</p>';
  return div;
};

legend.addTo(map);

// ============================================
// SCALE CONTROL
// ============================================
L.control
  .scale({
    imperial: false,
    metric: true,
    position: 'bottomright',
  })
  .addTo(map);

console.log('🗺️ Interactive GIS Map Ready!');
console.log('📊 Statistics:', stats);
