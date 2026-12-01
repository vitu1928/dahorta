import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, OnInit, input, effect, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { getVersion, setWorkerUrl } from 'maplibre-gl';
import { Address } from '../data-access/customer.models';

setWorkerUrl(`/assets/maplibre-gl-worker.mjs?v=${getVersion()}`);

interface GeocodedAddress {
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  quarter?: string;
  residential?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  postcode?: string;
}

interface GeocodeResult {
  lat: string;
  lon: string;
  address?: GeocodedAddress;
}

interface PhotonFeature {
  geometry: {
    coordinates: [number, number];
  };
  properties: {
    house_number?: string;
    housenumber?: string;
    road?: string;
    street?: string;
    neighbourhood?: string;
    district?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    locality?: string;
    postcode?: string;
  };
}

interface GeocodeLookup {
  query: string;
  matches: (result: GeocodeResult) => boolean;
  approximate: (result: GeocodeResult) => boolean;
}

interface PhotonLookup {
  query: string;
  matches: (feature: PhotonFeature) => boolean;
  approximate: (feature: PhotonFeature) => boolean;
}

@Component({
  selector: 'app-delivery-map',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section
      class="relative overflow-hidden rounded-2xl border"
      style="background: var(--muted); border-color: var(--border);"
      aria-label="Rastreamento ao vivo"
    >
      <header
        class="flex items-center justify-between px-4 py-3"
        style="border-bottom: 1px solid var(--border); background: var(--card);"
      >
        <div class="flex items-center gap-2">
          <span class="h-2 w-2 rounded-full" [class.animate-pulse]="visibleMotoboyLocation()" [style.background]="locationAge() < 30 ? '#22c55e' : locationAge() < 120 ? '#f59e0b' : '#9ca3af'"></span>
          <span class="text-[13px] font-semibold text-foreground">
            {{ locationStatusText() }}
          </span>
        </div>
        <div
          class="flex items-center gap-1.5 rounded-lg px-2.5 py-1"
          style="background: rgba(212,116,95,0.1); border: 1px solid rgba(212,116,95,0.2);"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="18.5" cy="17.5" r="3.5" />
            <circle cx="5.5" cy="17.5" r="3.5" />
            <circle cx="15" cy="5" r="1" />
            <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
          </svg>
          <span class="text-xs font-semibold" [style.color]="locationBadgeColor()">{{ locationStatusText() }}</span>
        </div>
      </header>

      <div class="relative bg-muted h-[300px]">
        <div #mapContainer class="w-full h-full"></div>
        <p
          *ngIf="address() && customerLocationLoading() && !tilesUnavailable()"
          class="absolute left-3 right-3 top-3 rounded-lg bg-white/95 px-3 py-2 text-center text-xs text-muted-foreground shadow"
          role="status"
        >
          Localizando o endereço informado...
        </p>
        <p
          *ngIf="address() && !customerLocationAvailable() && !customerLocationLoading() && !tilesUnavailable()"
          class="absolute left-3 right-3 top-3 rounded-lg bg-white/95 px-3 py-2 text-center text-xs text-muted-foreground shadow"
        >
          Não foi possível localizar esse endereço no serviço de mapas.
        </p>
        <p
          *ngIf="customerLocationApproximate()"
          class="absolute left-3 right-3 top-3 rounded-lg bg-white/95 px-3 py-2 text-center text-xs text-muted-foreground shadow"
          role="status"
        >
          Marcador aproximado da região informada; não representa o endereço exato.
        </p>
        <p
          *ngIf="tilesUnavailable()"
          class="absolute left-3 right-3 top-3 rounded-lg bg-white/95 px-3 py-2 text-center text-xs text-muted-foreground shadow"
          role="status"
        >
          Não foi possível carregar os mapas. A rede pode estar bloqueando o serviço de mapas; tente novamente em outra rede.
        </p>
        <p
          *ngIf="visibleMotoboyLocation() && customerLocationAvailable()"
          class="absolute bottom-2 left-2 rounded bg-white/90 px-2 py-1 text-[10px] text-muted-foreground"
        >
          Linha direta entre as posições, não é uma rota pelas ruas.
        </p>
      </div>

      <footer
        class="flex items-center justify-between px-4 py-3"
        style="background: var(--card); border-top: 1px solid var(--border);"
      >
        <div class="flex items-center gap-2">
          <div class="flex h-6 w-6 items-center justify-center rounded-full" style="background: rgba(212,116,95,0.12); font-size: 12px;">
            🛵
          </div>
          <div>
            <p class="text-xs font-semibold text-foreground">{{ motoboyName() || 'Entregador' }}</p>
            <p class="text-[11px] text-muted-foreground">Motoboy</p>
          </div>
        </div>

        <!-- Location freshness badge -->
        <div class="flex flex-col items-end gap-0.5">
          @if (lastLocationUpdate()) {
            <div class="flex items-center gap-1.5">
              <span
                class="h-2 w-2 rounded-full"
                [style.background]="locationBadgeColor()"
                [class.animate-pulse]="locationAge() < 60"
              ></span>
              <span class="text-[10px] font-semibold" [style.color]="locationBadgeColor()">
                {{ locationStatusText() }}
              </span>
            </div>
            <span class="text-[10px] text-muted-foreground">
              {{ locationAgeText() }} · {{ lastUpdateTimeText() }}
            </span>
          } @else if (customerAddress()) {
            <div class="max-w-[60%] text-right">
              <p class="text-[10px] text-muted-foreground">Entregando em</p>
              <p class="overflow-hidden text-ellipsis whitespace-nowrap text-[11px] text-muted-foreground">
                {{ customerAddress() }}
              </p>
            </div>
          } @else {
            <span class="text-[10px] text-muted-foreground">Aguardando sinal GPS...</span>
          }
        </div>
      </footer>
    </section>
  `,
  styles: [`
    :host ::ng-deep .leaflet-control-container .leaflet-routing-container {
      display: none !important;
    }
    :host ::ng-deep .leaflet-container {
      font-family: inherit;
    }
    :host ::ng-deep .motoboy-tooltip {
      background-color: var(--primary, #4C7C59) !important;
      color: white !important;
      border: 1px solid white !important;
      font-weight: 600 !important;
      border-radius: 6px !important;
      font-size: 11px !important;
      padding: 3px 8px !important;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3) !important;
    }
    :host ::ng-deep .motoboy-tooltip::before {
      border-top-color: var(--primary, #4C7C59) !important;
    }
  `]
})
export class DeliveryMapComponent implements AfterViewInit, OnDestroy, OnInit {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef;

  readonly motoboyName = input<string | undefined>();
  readonly customerAddress = input<string | undefined>();
  readonly address = input<Address | undefined>();
  readonly motoboyLocation = input<{ lat: number; lng: number } | null>(null);
  readonly lastLocationUpdate = input<number | null>(null);

  // Ticks every second to keep relative time fresh
  private readonly _now = signal<number>(Date.now());
  private _nowInterval: any = null;

  readonly locationAge = computed(() => {
    const ts = this.lastLocationUpdate();
    if (!ts) return Infinity;
    return Math.floor((this._now() - ts) / 1000);
  });

  readonly visibleMotoboyLocation = computed(() => this.motoboyLocation());

  readonly locationBadgeColor = computed(() => {
    const age = this.locationAge();
    if (age < 30) return '#22c55e';   // verde — fresco
    if (age < 120) return '#f59e0b';  // amarelo — um pouco defasado
    return '#9ca3af';                 // cinza — sem sinal recente
  });

  readonly locationStatusText = computed(() => {
    const age = this.locationAge();
    if (age < 30) return 'Localização ao vivo';
    if (age < 120) return 'Sinal fraco';
    return 'Sem sinal GPS';
  });

  readonly locationAgeText = computed(() => {
    const age = this.locationAge();
    if (!isFinite(age)) return 'Aguardando...';
    if (age < 60) return `há ${age}s`;
    const mins = Math.floor(age / 60);
    return `há ${mins} min`;
  });

  readonly lastUpdateTimeText = computed(() => {
    const ts = this.lastLocationUpdate();
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });

  private map?: L.Map;
  private customerMarker?: L.Marker;
  private motoboyMarker?: L.Marker;
  private routeLine?: L.Polyline;
  private readonly resolvedCustomerCoords = signal<L.LatLngExpression | null>(null);
  readonly customerLocationAvailable = computed(() => this.resolvedCustomerCoords() !== null);
  readonly customerLocationLoading = signal(false);
  readonly customerLocationApproximate = signal(false);
  readonly tilesUnavailable = signal(false);
  private geocodeRequestId = 0;
  private readonly customerIcon = L.divIcon({
    html: `<div style="background-color:#22c55e;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;border:2px solid white;box-shadow:0 2px 5px rgba(0,0,0,0.3);">🏠</div>`,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });

  private normalizeAddressPart(value: string) {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/^(rua|r|avenida|av|travessa|tv|alameda|al|estrada|rodovia)\s+/, '');
  }

  private matchesCity(result: GeocodeResult, addr: Address) {
    const resultAddress = result.address;
    if (!resultAddress) return false;

    const city = this.normalizeAddressPart(addr.city).replace(/\s+[a-z]{2}$/, '');
    const resultCities = [
      resultAddress.city,
      resultAddress.town,
      resultAddress.village,
      resultAddress.municipality
    ].filter((value): value is string => Boolean(value));
    if (city && !resultCities.some(value => {
      const normalized = this.normalizeAddressPart(value);
      return normalized === city || normalized.startsWith(`${city} `) || city.startsWith(`${normalized} `);
    })) {
      return false;
    }

    return true;
  }

  private matchesNeighborhood(result: GeocodeResult, addr: Address) {
    const resultAddress = result.address;
    if (!resultAddress) return false;
    const neighborhood = this.normalizeAddressPart(addr.neighborhood);
    const resultNeighborhoods = [
      resultAddress.neighbourhood,
      resultAddress.suburb,
      resultAddress.city_district,
      resultAddress.quarter,
      resultAddress.residential
    ].filter((value): value is string => Boolean(value));
    if (neighborhood && !resultNeighborhoods.some(value => {
      const normalized = this.normalizeAddressPart(value);
      return normalized === neighborhood || normalized.includes(neighborhood) || neighborhood.includes(normalized);
    })) {
      return false;
    }

    return true;
  }

  private matchesStreet(result: GeocodeResult, addr: Address) {
    if (!this.matchesStreetAndCity(result, addr)) {
      return false;
    }

    return !addr.neighborhood || this.matchesNeighborhood(result, addr);
  }

  private matchesStreetAndCity(result: GeocodeResult, addr: Address) {
    const resultAddress = result.address;
    if (!resultAddress || !this.matchesCity(result, addr)) {
      return false;
    }

    const street = this.normalizeAddressPart(addr.street);
    if (street && (!resultAddress.road || this.normalizeAddressPart(resultAddress.road) !== street)) {
      return false;
    }

    const number = addr.number.trim().toLowerCase();
    if (number && resultAddress.house_number && resultAddress.house_number.trim().toLowerCase() !== number) {
      return false;
    }

    return true;
  }

  private matchesPostcode(result: GeocodeResult, addr: Address) {
    const zipCode = addr.zipCode.replace(/\D/g, '');
    const resultZipCode = result.address?.postcode?.replace(/\D/g, '');
    if (zipCode && resultZipCode !== zipCode) {
      return false;
    }

    return this.matchesCity(result, addr);
  }

  private matchesPhotonAddress(feature: PhotonFeature, addr: Address, requireNeighborhood = true) {
    const properties = feature.properties;
    const city = properties.city || properties.town || properties.village || properties.municipality;
    const inputCity = this.normalizeAddressPart(addr.city).replace(/\s+[a-z]{2}$/, '');
    const resultCity = city ? this.normalizeAddressPart(city) : '';
    if (inputCity && resultCity && resultCity !== inputCity) return false;

    const inputZip = addr.zipCode.replace(/\D/g, '');
    const resultZip = properties.postcode?.replace(/\D/g, '');
    if (inputZip && resultZip && inputZip !== resultZip) return false;
    if (inputCity && !resultCity && inputZip !== resultZip) return false;

    const neighborhood = properties.district || properties.neighbourhood || properties.suburb || properties.locality;
    if (requireNeighborhood && addr.neighborhood && neighborhood
      && this.normalizeAddressPart(neighborhood) !== this.normalizeAddressPart(addr.neighborhood)) {
      return false;
    }

    const street = properties.street || properties.road;
    if (addr.street && street
      && this.normalizeAddressPart(street) !== this.normalizeAddressPart(addr.street)) {
      return false;
    }

    const number = properties.house_number || properties.housenumber;
    return !addr.number || !number || number.trim().toLowerCase() === addr.number.trim().toLowerCase();
  }

  private matchesPhotonStreet(feature: PhotonFeature, addr: Address) {
    const street = feature.properties.street || feature.properties.road;
    return street !== undefined
      && this.normalizeAddressPart(street) === this.normalizeAddressPart(addr.street)
      && this.matchesPhotonAddress(feature, addr, false);
  }

  private async geocodeWithPhoton(addr: Address, requestId: number) {
    const street = [addr.number, addr.street].filter(Boolean).join(' ');
    const normalize = (value: string) => this.normalizeAddressPart(value);
    const inputZip = addr.zipCode.replace(/\D/g, '');
    const lookups: PhotonLookup[] = [];

    if (street && addr.street) {
      lookups.push({
        query: [street, addr.neighborhood, addr.city, addr.zipCode, 'Brasil'].filter(Boolean).join(', '),
        matches: feature => {
          const resultStreet = feature.properties.street || feature.properties.road;
          if (!resultStreet || normalize(resultStreet) !== normalize(addr.street)) return false;
          return this.matchesPhotonAddress(feature, addr);
        },
        approximate: feature => {
          const number = feature.properties.house_number || feature.properties.housenumber;
          return !number || number.trim().toLowerCase() !== addr.number.trim().toLowerCase();
        }
      });
    }

    if (addr.street) {
      lookups.push({
        query: [addr.street, addr.city, 'Brasil'].filter(Boolean).join(', '),
        matches: feature => this.matchesPhotonStreet(feature, addr),
        approximate: () => true
      });
    }

    if (inputZip) {
      lookups.push({
        query: [addr.zipCode, addr.city, 'Brasil'].filter(Boolean).join(', '),
        matches: feature => feature.properties.postcode?.replace(/\D/g, '') === inputZip
          && this.matchesPhotonAddress(feature, addr),
        approximate: () => true
      });
    }

    if (addr.neighborhood) {
      lookups.push({
        query: [addr.neighborhood, addr.city, 'Brasil'].filter(Boolean).join(', '),
        matches: feature => {
          const neighborhood = feature.properties.district
            || feature.properties.neighbourhood
            || feature.properties.suburb
            || feature.properties.locality;
          if (!neighborhood || normalize(neighborhood) !== normalize(addr.neighborhood)) return false;
          return this.matchesPhotonAddress(feature, addr);
        },
        approximate: () => true
      });
    }

    for (const [index, lookup] of lookups.entries()) {
      if (index > 0) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (requestId !== this.geocodeRequestId) return false;
      }

      const params = new URLSearchParams({ q: lookup.query, limit: '10', lang: 'en' });
      const response = await fetch(`https://photon.komoot.io/api/?${params}`);
      if (!response.ok) throw new Error(`Photon geocoding failed with status ${response.status}`);
      const data = await response.json() as { features: PhotonFeature[] };
      if (requestId !== this.geocodeRequestId) return false;

      for (const feature of data.features) {
        if (!lookup.matches(feature)) continue;
        const [lng, lat] = feature.geometry.coordinates;
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
          continue;
        }

        this.setCustomerCoords([lat, lng], lookup.approximate(feature));
        return true;
      }
    }

    return false;
  }

  private async geocodeAddress(addr: Address) {
    const requestId = ++this.geocodeRequestId;
    this.customerLocationLoading.set(true);
    const street = [addr.street, addr.number].filter(Boolean).join(' ');
    const lookups: GeocodeLookup[] = [];
    if (street) {
      lookups.push({
        query: [street, addr.neighborhood, addr.city, addr.zipCode, 'Brasil'].filter(Boolean).join(', '),
        matches: (result: GeocodeResult) => this.matchesStreet(result, addr),
        approximate: (result: GeocodeResult) => !result.address?.house_number
      });
    }
    if (addr.street) {
      lookups.push({
        query: [addr.street, addr.city, 'Brasil'].filter(Boolean).join(', '),
        matches: (result: GeocodeResult) => this.matchesStreetAndCity(result, addr),
        approximate: () => true
      });
    }
    if (addr.zipCode) {
      lookups.push({
        query: [addr.zipCode, addr.city, 'Brasil'].filter(Boolean).join(', '),
        matches: (result: GeocodeResult) => this.matchesPostcode(result, addr),
        approximate: () => true
      });
    }
    if (addr.neighborhood) {
      lookups.push({
        query: [addr.neighborhood, addr.city, 'Brasil'].filter(Boolean).join(', '),
        matches: (result: GeocodeResult) => this.matchesCity(result, addr) && this.matchesNeighborhood(result, addr),
        approximate: () => true
      });
    }
    for (const [index, lookup] of lookups.entries()) {
      if (index > 0) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (requestId !== this.geocodeRequestId) return;
      }

      try {
        const params = new URLSearchParams({
          format: 'jsonv2',
          q: lookup.query,
          countrycodes: 'br',
          limit: '5',
          addressdetails: '1'
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
        if (!response.ok) throw new Error(`Geocoding request failed with status ${response.status}`);
        const results = await response.json() as GeocodeResult[];
        if (requestId !== this.geocodeRequestId) return;

        for (const result of results) {
          if (!lookup.matches(result)) continue;
          const lat = Number(result.lat);
          const lon = Number(result.lon);
          if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
            continue;
          }
          this.setCustomerCoords([lat, lon], lookup.approximate(result));
          return;
        }
      } catch (error) {
        if (requestId !== this.geocodeRequestId) return;
        console.error('Geocoding error:', error);
      }
    }

    if (requestId === this.geocodeRequestId) {
      try {
        if (await this.geocodeWithPhoton(addr, requestId)) return;
      } catch (error) {
        if (requestId !== this.geocodeRequestId) return;
        console.error('Photon geocoding error:', error);
      }
    }

    if (requestId === this.geocodeRequestId) {
      console.warn('Não foi possível localizar o endereço de entrega no mapa.');
      this.setCustomerCoords(null);
      this.customerLocationLoading.set(false);
    }
  }

  constructor() {
    // Reactively update motoboy position when coordinates signal updates
    effect(() => {
      const loc = this.visibleMotoboyLocation();
      this.updateMotoboyPosition(loc);
    });

    // Whenever the address input changes, recompute customer coords via Nominatim
    effect(() => {
      const addr = this.address();
      if (addr) {
        this.geocodeAddress(addr);
      } else {
        this.geocodeRequestId++;
        this.customerLocationLoading.set(false);
        this.setCustomerCoords(null);
      }
    });
  }

  ngOnInit() {
    // Tick every second so locationAge() updates reactively in the template
    this._nowInterval = setInterval(() => {
      this._now.set(Date.now());
    }, 1000);
  }

  ngAfterViewInit() {
    this.initMap();
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.remove();
    }
    if (this._nowInterval) {
      clearInterval(this._nowInterval);
    }
  }

  private initMap() {
    // Create Leaflet map instance
    this.map = L.map(this.mapContainer.nativeElement, {
      zoomControl: true,
      dragging: true,
      touchZoom: true,
      scrollWheelZoom: false
    }).setView(
      this.visibleMotoboyLocation()
        ? [this.visibleMotoboyLocation()!.lat, this.visibleMotoboyLocation()!.lng]
        : [-23.5505, -46.6333],
      12
    );

    this.map.attributionControl.addAttribution(
      '<a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> | &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> | Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    );

    const tiles = maplibreGL({
      style: 'https://tiles.openfreemap.org/styles/liberty',
      attributionControl: false
    });
    tiles.addTo(this.map);
    tiles.getMaplibreMap().on('error', event => {
      this.tilesUnavailable.set(true);
      console.error('MapLibre map error:', event.error);
    });

    this.updateCustomerMarker(this.resolvedCustomerCoords());
    this.updateRoute();

    // Update motoboy location immediately if already available
    if (this.visibleMotoboyLocation()) {
      this.updateMotoboyPosition(this.visibleMotoboyLocation());
    }
  }

  private updateRoute() {
    if (!this.map) return;

    const loc = this.visibleMotoboyLocation();
    const destination = this.resolvedCustomerCoords();
    if (!loc || !destination || this.customerLocationApproximate()) {
      this.routeLine?.remove();
      this.routeLine = undefined;
      if (destination && (!loc || this.customerLocationApproximate())) {
        this.map.setView(destination, Math.max(this.map.getZoom(), 15));
      }
      return;
    }
    const start = [loc.lat, loc.lng] as L.LatLngExpression;
    const end = destination;

    if (this.routeLine) {
      this.routeLine.setLatLngs([start, end]);
    } else {
      this.routeLine = L.polyline([start, end], {
        color: '#d4745f',
        weight: 4,
        opacity: 0.8,
        dashArray: '5, 10'
      }).addTo(this.map);
    }

    // Adjust bounds to keep everything in view
    const bounds = L.latLngBounds([start, end]);
    this.map.fitBounds(bounds, { padding: [40, 40] });
  }

  private setCustomerCoords(coords: L.LatLngExpression | null, approximate = false) {
    this.resolvedCustomerCoords.set(coords);
    this.customerLocationLoading.set(false);
    this.customerLocationApproximate.set(coords !== null && approximate);
    this.updateCustomerMarker(coords);
    this.updateRoute();
  }

  private updateCustomerMarker(coords: L.LatLngExpression | null) {
    if (!this.map) return;
    if (!coords) {
      this.customerMarker?.remove();
      this.customerMarker = undefined;
      return;
    }

    if (this.customerMarker) {
      this.customerMarker.setLatLng(coords);
    } else {
      this.customerMarker = L.marker(coords, { icon: this.customerIcon, zIndexOffset: 1000 })
        .bindPopup('<b>Destino da Entrega</b>')
        .addTo(this.map);
    }
  }

  private updateMotoboyPosition(loc: { lat: number; lng: number } | null) {
    if (!this.map) return;

    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      const coords: L.LatLngExpression = [loc.lat, loc.lng];

      const motoboyIcon = L.divIcon({
        html: `
          <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
            <div style="
              position: absolute;
              width: 36px;
              height: 36px;
              border-radius: 50%;
              background-color: rgba(212,116,95,0.4);
              animation: map-ping 1.5s ease-out infinite;
            "></div>
            <div style="
              position: relative;
              background-color: #d4745f;
              color: white;
              width: 28px;
              height: 28px;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 14px;
              border: 2px solid white;
              box-shadow: 0 2px 6px rgba(0,0,0,0.4);
            ">🛵</div>
          </div>
          <style>
            @keyframes map-ping {
              0% { transform: scale(0.6); opacity: 1; }
              100% { transform: scale(1.4); opacity: 0; }
            }
          </style>
        `,
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      });

      if (this.motoboyMarker) {
        this.motoboyMarker.setLatLng(coords);
      } else {
        this.motoboyMarker = L.marker(coords, { icon: motoboyIcon })
          .addTo(this.map);
      }

      this.motoboyMarker.bindTooltip(`<b>${this.motoboyName() || 'Entregador'}</b>`, {
        permanent: true,
        direction: 'top',
        className: 'motoboy-tooltip'
      }).openTooltip();

      this.updateRoute();
    } else {
      if (this.motoboyMarker) {
        this.motoboyMarker.remove();
        this.motoboyMarker = undefined;
      }
      this.updateRoute();
    }
  }
}
