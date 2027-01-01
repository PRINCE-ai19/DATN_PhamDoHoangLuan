import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';

const MapWebView = WebView as unknown as React.ComponentType<any>;

export interface NavDestination {
  orderId?: number;
  orderCode?: string;
  pickupLat: number;
  pickupLng: number;
  pickupAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  deliveryAddress: string;
  hasPickedUp?: boolean;
  syncKey?: number;
}

export interface OsrmNavigationMapProps {
  shipperLat: number;
  shipperLng: number;
  destination?: NavDestination | null;
  isNavigating?: boolean;
  isSimulating?: boolean;
  onSimulationStep?: (lat: number, lng: number, speedKmh: number) => void;
  onSimulationEnd?: () => void;
}

const OSRM_ENDPOINTS = [
  'https://routing.openstreetmap.de/routed-car/route/v1/driving',
  'https://router.project-osrm.org/route/v1/driving',
  'https://routing.openstreetmap.de/routed-bike/route/v1/driving',
];

async function fetchStreetRouteCoordinates(
  waypointsStr: string
): Promise<Array<[number, number]> | null> {
  for (const baseUrl of OSRM_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const url = `${baseUrl}/${waypointsStr}?overview=full&geometries=geojson`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'DeliveryShipperApp/1.0',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const coords = data?.routes?.[0]?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length > 1) {
        return coords.map((c: [number, number]) => [c[1], c[0]]);
      }
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Bản đồ OpenStreetMap (Leaflet) tích hợp OSRM Routing API (miễn phí 100%, đa máy chủ dự phòng)
 * - Vẽ tuyến đường chỉ đường thực tế bám sát đường phố: Shipper -> Điểm lấy hàng -> Điểm giao hàng
 */
export const OsrmNavigationMap: React.FC<OsrmNavigationMapProps> = ({
  shipperLat,
  shipperLng,
  destination,
  isNavigating = false,
  isSimulating = false,
  onSimulationStep,
  onSimulationEnd,
}) => {
  const webViewRef = useRef<any>(null);
  const [mapReadyTick, setMapReadyTick] = useState(0);
  const initLatRef = useRef(shipperLat);
  const initLngRef = useRef(shipperLng);

  const html = useMemo(
    () => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }
    .leaflet-control-attribution { display: none !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var initPos = [${initLatRef.current}, ${initLngRef.current}];
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView(initPos, 15);
    L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    }).addTo(map);

    var routeLayer = L.layerGroup().addTo(map);
    var routeCoordinates = [];
    var simIndex = 0;
    var simTimer = null;
    var isNavMode = false;
    var hasActiveRoute = false;

    // Vòng tròn vàng nhạt xung quanh Shipper giống giao diện mẫu
    var haloCircle = L.circle(initPos, {
      radius: 260,
      color: '#F59E0B',
      weight: 1,
      fillColor: '#FCD34D',
      fillOpacity: 0.35
    }).addTo(map);

    var shipperIcon = L.divIcon({
      className: 'shipper-pin',
      html: '<div style="transform:translate(-50%,-50%);width:38px;height:38px;border-radius:19px;background:#FFFFFF;border:3px solid #EA580C;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:20px;">🛵</div>',
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    var shipperMarker = L.marker(initPos, {
      icon: shipperIcon,
      zIndexOffset: 1000
    }).addTo(map);

    window.updateShipperLocation = function(lat, lng) {
      var pos = [lat, lng];
      shipperMarker.setLatLng(pos);
      haloCircle.setLatLng(pos);
      if (isNavMode) {
        map.panTo(pos, { animate: true, duration: 0.4 });
      } else if (!hasActiveRoute) {
        map.panTo(pos, { animate: true, duration: 0.5 });
      } else if (!map.getBounds().pad(-0.15).contains(pos)) {
        map.panTo(pos, { animate: true, duration: 0.4 });
      }
    };

    window.setNavigationMode = function(enabled) {
      isNavMode = !!enabled;
      if (isNavMode) {
        map.setZoom(16, { animate: true });
        map.panTo(shipperMarker.getLatLng(), { animate: true });
      }
    };

    window.startSimulation = function() {
      if (simTimer) clearInterval(simTimer);
      if (!routeCoordinates || routeCoordinates.length === 0) return;
      simIndex = 0;
      simTimer = setInterval(function() {
        if (simIndex >= routeCoordinates.length) {
          clearInterval(simTimer);
          simTimer = null;
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SIM_END' }));
          }
          return;
        }
        var p = routeCoordinates[simIndex];
        var lat = p[0];
        var lng = p[1];
        shipperMarker.setLatLng([lat, lng]);
        haloCircle.setLatLng([lat, lng]);
        map.panTo([lat, lng], { animate: true, duration: 0.3 });
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'GPS_UPDATE',
            lat: lat,
            lng: lng,
            speed: 32,
            progress: Math.round((simIndex / routeCoordinates.length) * 100)
          }));
        }
        simIndex++;
      }, 700);
    };

    window.stopSimulation = function() {
      if (simTimer) {
        clearInterval(simTimer);
        simTimer = null;
      }
    };

    var currentFitBoundsFn = null;
    var routePolylineLayer = null;

    window.setupRoutePins = function(sLat, sLng, dest) {
      shipperMarker.setLatLng([sLat, sLng]);
      haloCircle.setLatLng([sLat, sLng]);
      routeLayer.clearLayers();
      routePolylineLayer = null;
      routeCoordinates = [];
      currentFitBoundsFn = null;
      hasActiveRoute = !!dest;
      if (!dest) {
        map.panTo([sLat, sLng], { animate: true, duration: 0.4 });
        return;
      }

      var pickupIcon = L.divIcon({
        className: 'pickup-pin',
        html: '<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;"><div style="background:#0D9488;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);margin-bottom:2px;">📦 Lấy hàng</div><div style="width:14px;height:14px;border-radius:7px;background:#14B8A6;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div></div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      var deliveryIcon = L.divIcon({
        className: 'delivery-pin',
        html: '<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;"><div style="background:#EA580C;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);margin-bottom:2px;">📍 Giao hàng</div><div style="width:16px;height:16px;border-radius:8px;background:#EA580C;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div></div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      L.marker([dest.pickupLat, dest.pickupLng], { icon: pickupIcon, zIndexOffset: 800 })
        .bindPopup('<b>Nhận hàng</b><br/>' + dest.pickupAddress)
        .addTo(routeLayer);

      L.marker([dest.deliveryLat, dest.deliveryLng], { icon: deliveryIcon, zIndexOffset: 900 })
        .bindPopup('<b>Giao hàng</b><br/>' + dest.deliveryAddress)
        .addTo(routeLayer);

      currentFitBoundsFn = function(extraBounds) {
        var bounds = L.latLngBounds([
          [sLat, sLng],
          [dest.pickupLat, dest.pickupLng],
          [dest.deliveryLat, dest.deliveryLng]
        ]);
        if (extraBounds) bounds.extend(extraBounds);
        map.fitBounds(bounds, {
          paddingTopLeft: [45, 85],
          paddingBottomRight: [45, 145],
          maxZoom: 16
        });
      };

      currentFitBoundsFn(null);
    };

    window.renderRouteLine = function(coords, isFallback) {
      if (!hasActiveRoute || !coords || !coords.length) return;
      if (routePolylineLayer) {
        routeLayer.removeLayer(routePolylineLayer);
      }
      routeCoordinates = coords;
      var style = isFallback
        ? { color: '#0284C7', weight: 4, dashArray: '8, 6' }
        : { color: '#0284C7', weight: 6, opacity: 0.9 };
      routePolylineLayer = L.polyline(routeCoordinates, style).addTo(routeLayer);
      if (!isNavMode && currentFitBoundsFn) {
        currentFitBoundsFn(routePolylineLayer.getBounds());
      }
    };

    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
    }
  </script>
</body>
</html>
`,
    []
  );

  useEffect(() => {
    if (!mapReadyTick || !webViewRef.current) return;
    webViewRef.current.injectJavaScript(
      `window.updateShipperLocation && window.updateShipperLocation(${shipperLat}, ${shipperLng}); true;`
    );
  }, [shipperLat, shipperLng, mapReadyTick]);

  useEffect(() => {
    if (!mapReadyTick || !webViewRef.current) return;
    let cancelled = false;

    const destJson = destination ? JSON.stringify(destination) : 'null';
    webViewRef.current.injectJavaScript(
      `window.setupRoutePins && window.setupRoutePins(${shipperLat}, ${shipperLng}, ${destJson}); true;`
    );

    if (!destination) return;

    const nearPickup =
      Math.abs(shipperLat - destination.pickupLat) < 0.00035 &&
      Math.abs(shipperLng - destination.pickupLng) < 0.00035;

    let waypointsStr = '';
    let fallbackCoords: Array<[number, number]> = [];

    if (destination.hasPickedUp) {
      waypointsStr = `${shipperLng},${shipperLat};${destination.deliveryLng},${destination.deliveryLat}`;
      fallbackCoords = [
        [shipperLat, shipperLng],
        [destination.deliveryLat, destination.deliveryLng],
      ];
    } else if (nearPickup) {
      waypointsStr = `${destination.pickupLng},${destination.pickupLat};${destination.deliveryLng},${destination.deliveryLat}`;
      fallbackCoords = [
        [destination.pickupLat, destination.pickupLng],
        [destination.deliveryLat, destination.deliveryLng],
      ];
    } else {
      waypointsStr = `${shipperLng},${shipperLat};${destination.pickupLng},${destination.pickupLat};${destination.deliveryLng},${destination.deliveryLat}`;
      fallbackCoords = [
        [shipperLat, shipperLng],
        [destination.pickupLat, destination.pickupLng],
        [destination.deliveryLat, destination.deliveryLng],
      ];
    }

    fetchStreetRouteCoordinates(waypointsStr).then((streetCoords) => {
      if (cancelled || !webViewRef.current) return;
      const coordsToDraw = streetCoords ?? fallbackCoords;
      const isFallback = !streetCoords;
      webViewRef.current.injectJavaScript(
        `window.renderRouteLine && window.renderRouteLine(${JSON.stringify(coordsToDraw)}, ${isFallback}); true;`
      );
    });

    return () => {
      cancelled = true;
    };
  }, [destination, mapReadyTick]);

  useEffect(() => {
    if (!mapReadyTick || !webViewRef.current) return;
    webViewRef.current.injectJavaScript(
      `window.setNavigationMode && window.setNavigationMode(${isNavigating ? 'true' : 'false'}); true;`
    );
  }, [isNavigating, mapReadyTick]);

  useEffect(() => {
    if (!mapReadyTick || !webViewRef.current) return;
    if (isSimulating) {
      webViewRef.current.injectJavaScript(`window.startSimulation && window.startSimulation(); true;`);
    } else {
      webViewRef.current.injectJavaScript(`window.stopSimulation && window.stopSimulation(); true;`);
    }
  }, [isSimulating, mapReadyTick]);

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'MAP_READY') {
        setMapReadyTick((t) => t + 1);
      } else if (data.type === 'GPS_UPDATE') {
        onSimulationStep?.(data.lat, data.lng, data.speed || 30);
      } else if (data.type === 'SIM_END') {
        onSimulationEnd?.();
      }
    } catch {}
  };

  return (
    <View style={styles.container}>
      <MapWebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost' }}
        mixedContentMode="always"
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setMapReadyTick((t) => (t === 0 ? 1 : t))}
        onMessage={handleMessage}
        style={{ flex: 1 }}
      />
      {mapReadyTick === 0 && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#0D9488" />
          <Text style={{ marginTop: 6, color: '#475569', fontSize: 12 }}>
            Đang tải bản đồ chỉ đường...
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#E2E8F0' },
  loading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
