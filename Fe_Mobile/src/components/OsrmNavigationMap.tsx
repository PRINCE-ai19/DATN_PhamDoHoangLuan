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

/**
 * Bản đồ OpenStreetMap (Leaflet) tích hợp OSRM Routing API (miễn phí 100%)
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
  const [ready, setReady] = useState(false);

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
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([10.7905, 106.6820], 15);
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
    var haloCircle = L.circle([10.7905, 106.6820], {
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

    var shipperMarker = L.marker([10.7905, 106.6820], {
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

    window.drawOsrmRoute = function(sLat, sLng, dest) {
      routeLayer.clearLayers();
      routeCoordinates = [];
      hasActiveRoute = !!dest;
      if (!dest) return;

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

      var fitAll = function(extraBounds) {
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

      // Fit ngay lập tức để luôn thấy rõ cả 2 đầu Lấy hàng & Giao hàng
      fitAll(null);

      // Gọi OSRM API miễn phí vẽ đường bám sát đường phố thật!
      // - Nếu đơn đã lấy hàng (hasPickedUp): chỉ đường thẳng từ vị trí xe -> điểm giao hàng (không vòng lại điểm lấy hàng)
      // - Nếu xe đã đứng ngay sát điểm lấy hàng (< ~35m): vẽ thẳng từ điểm lấy hàng -> điểm giao hàng để tránh vòng U-turn trên đường lớn
      var nearPickup =
        Math.abs(sLat - dest.pickupLat) < 0.00035 &&
        Math.abs(sLng - dest.pickupLng) < 0.00035;

      var waypointsStr = '';
      var fallbackCoords = [];
      if (dest.hasPickedUp) {
        waypointsStr = sLng + ',' + sLat + ';' + dest.deliveryLng + ',' + dest.deliveryLat;
        fallbackCoords = [[sLat, sLng], [dest.deliveryLat, dest.deliveryLng]];
      } else if (nearPickup) {
        waypointsStr = dest.pickupLng + ',' + dest.pickupLat + ';' + dest.deliveryLng + ',' + dest.deliveryLat;
        fallbackCoords = [[dest.pickupLat, dest.pickupLng], [dest.deliveryLat, dest.deliveryLng]];
      } else {
        waypointsStr =
          sLng + ',' + sLat + ';' +
          dest.pickupLng + ',' + dest.pickupLat + ';' +
          dest.deliveryLng + ',' + dest.deliveryLat;
        fallbackCoords = [[sLat, sLng], [dest.pickupLat, dest.pickupLng], [dest.deliveryLat, dest.deliveryLng]];
      }

      var url = 'https://router.project-osrm.org/route/v1/driving/'
        + waypointsStr
        + '?overview=full&geometries=geojson';

      fetch(url)
        .then(function(r) { return r.json(); })
        .then(function(data) {
          if (data && data.routes && data.routes.length > 0) {
            routeCoordinates = data.routes[0].geometry.coordinates.map(function(c) { return [c[1], c[0]]; });
            var line = L.polyline(routeCoordinates, { color: '#0284C7', weight: 6, opacity: 0.9 }).addTo(routeLayer);
            if (!isNavMode) {
              fitAll(line.getBounds());
            }
          } else {
            routeCoordinates = fallbackCoords;
            var fallback = L.polyline(routeCoordinates, {
              color: '#0284C7', weight: 4, dashArray: '8, 6'
            }).addTo(routeLayer);
            if (!isNavMode) {
              fitAll(fallback.getBounds());
            }
          }
        })
        .catch(function() {
          routeCoordinates = fallbackCoords;
          var fallback = L.polyline(routeCoordinates, {
            color: '#0284C7', weight: 4, dashArray: '8, 6'
          }).addTo(routeLayer);
          if (!isNavMode) {
            fitAll(fallback.getBounds());
          }
        });
    };
  </script>
</body>
</html>
`,
    []
  );

  useEffect(() => {
    if (!ready || !webViewRef.current) return;
    webViewRef.current.injectJavaScript(
      `window.updateShipperLocation && window.updateShipperLocation(${shipperLat}, ${shipperLng}); true;`
    );
  }, [shipperLat, shipperLng, ready]);

  useEffect(() => {
    if (!ready || !webViewRef.current) return;
    const destJson = destination ? JSON.stringify(destination) : 'null';
    webViewRef.current.injectJavaScript(
      `window.drawOsrmRoute && window.drawOsrmRoute(${shipperLat}, ${shipperLng}, ${destJson}); true;`
    );
  }, [destination, ready]);

  useEffect(() => {
    if (!ready || !webViewRef.current) return;
    webViewRef.current.injectJavaScript(
      `window.setNavigationMode && window.setNavigationMode(${isNavigating ? 'true' : 'false'}); true;`
    );
  }, [isNavigating, ready]);

  useEffect(() => {
    if (!ready || !webViewRef.current) return;
    if (isSimulating) {
      webViewRef.current.injectJavaScript(`window.startSimulation && window.startSimulation(); true;`);
    } else {
      webViewRef.current.injectJavaScript(`window.stopSimulation && window.stopSimulation(); true;`);
    }
  }, [isSimulating, ready]);

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'GPS_UPDATE') {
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
        source={{ html }}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setReady(true)}
        onMessage={handleMessage}
        style={{ flex: 1 }}
      />
      {!ready && (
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
