/**
 * ŞileKampüs: Enerji Avcısı
 * Leaflet + OpenStreetMap Gerçek Şile Kampüsü Görev Haritası
 */

import {
    CAMPUS_BUILDINGS,
    MISSION_ROUTE_IDS,
    getBuildingById
} from './config.js';

export class CampusMap {
    constructor() {
        this.map = null;
        this.markers = new Map();
        this.init();
    }

    init() {
        const container = document.getElementById('campus-map');
        if (!container || typeof window.L === 'undefined') return;

        const L = window.L;

        // Işık Üniversitesi Şile Kampüsü merkezi (41.1680, 29.5630, zoom 16)
        this.map = L.map(container, {
            center: [41.1680, 29.5630],
            zoom: 16,
            scrollWheelZoom: false
        });

        // OpenStreetMap katmanı (sağ alttaki atıf satırı korunur)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
        }).addTo(this.map);

        // Görev rotası: Yemekhane -> LMF -> AMF -> DK
        const routeLatLngs = MISSION_ROUTE_IDS
            .map((id) => getBuildingById(id))
            .filter(Boolean)
            .map((b) => [b.lat, b.lng]);

        if (routeLatLngs.length >= 2) {
            // Alt parlak çizgi (camgöbeği kesikli)
            L.polyline(routeLatLngs, {
                color: '#00F5D4',
                weight: 6,
                opacity: 0.35,
                dashArray: '10 10'
            }).addTo(this.map);

            // Üst ana çizgi (elektrik sarısı kesikli)
            L.polyline(routeLatLngs, {
                color: '#FEE440',
                weight: 3.5,
                opacity: 0.95,
                dashArray: '9 9'
            }).addTo(this.map);
        }

        // Özel renkli DivIcon markerlar
        CAMPUS_BUILDINGS.forEach((b) => {
            const icon = L.divIcon({
                className: 'campus-div-icon',
                html: `<div class="campus-marker-pin" style="border-color:${b.mapColor}; box-shadow:0 0 14px ${b.mapColor}66;">${b.shortName}</div>`,
                iconSize: [38, 38],
                iconAnchor: [19, 19],
                popupAnchor: [0, -20]
            });

            const popupHtml = `
                <div class="popup-title">${b.name}</div>
                <div>${b.description}</div>
                <div class="popup-mission">${b.missionNote}</div>
                <span class="popup-points">${b.missionPoints}</span>
            `;

            const marker = L.marker([b.lat, b.lng], { icon })
                .addTo(this.map)
                .bindPopup(popupHtml);

            this.markers.set(b.id, marker);
        });

        this.buildRouteSidebar();
    }

    buildRouteSidebar() {
        const listEl = document.getElementById('map-route-list');
        if (!listEl) return;
        listEl.innerHTML = '';

        MISSION_ROUTE_IDS.forEach((id, index) => {
            const b = getBuildingById(id);
            if (!b) return;
            const li = document.createElement('li');
            li.className = 'route-item';
            li.innerHTML = `
                <span class="route-index">${index + 1}</span>
                <div>
                    <strong>${b.name}</strong>
                    <span>${b.missionNote}</span>
                </div>
            `;
            li.addEventListener('click', () => {
                if (!this.map) return;
                this.map.flyTo([b.lat, b.lng], 17, { duration: 0.7 });
                setTimeout(() => {
                    this.markers.get(b.id)?.openPopup();
                }, 400);
            });
            listEl.appendChild(li);
        });
    }

    invalidate() {
        if (!this.map) return;
        setTimeout(() => {
            this.map.invalidateSize();
        }, 120);
    }
}
