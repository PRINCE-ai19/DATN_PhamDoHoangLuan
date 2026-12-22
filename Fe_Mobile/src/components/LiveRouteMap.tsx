import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Platform, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { RouteStop } from '../services/gpsSimulatorService';

const MapWebView = WebView as unknown as React.ComponentType<any>;

interface LiveRouteMapProps {
  stops: RouteStop[];
  currentLat: number;
  currentLng: number;
  currentLabel: string;
  isResetting?: boolean;
  height?: number;
}

export const LiveRouteMap: React.FC<LiveRouteMapProps> = ({
  stops,
  currentLat,
  currentLng,
  currentLabel,
  height = 310,
}) => {
  const webViewRef = useRef<any>(null);
  const [mapReady, setMapReady] = useState(false);

  // HTML Leaflet + OpenStreetMap chỉ khởi tạo 1 lần để không reload khi xe di chuyển
  const mapHtml = useMemo(
    () => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .legend {
      position: absolute;
      bottom: 10px;
      left: 10px;
      z-index: 1000;
      background: rgba(255,255,255,0.94);
      padding: 6px 10px;
      border-radius: 10px;
      font-size: 11px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.18);
      display: flex;
      gap: 10px;
      color: #1e293b;
      font-weight: 600;
    }
    .leaflet-control-attribution { display: none !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="legend">
    <span>🏠 Xuất phát</span>
    <span>📦 Lấy hàng</span>
    <span>🔵 Giao hàng</span>
    <span>🛵 Shipper</span>
  </div>
  <script>
    var map = L.map('map', { zoomControl: true, attributionControl: false }).setView([10.7905, 106.6820], 13);
    L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    }).addTo(map);

    var routeLayer = L.layerGroup().addTo(map);
    var traveledPoints = [];
    var traveledLine = L.polyline([], {
      color: '#16A34A',
      weight: 5,
      opacity: 0.9
    }).addTo(map);

    var shipperIcon = L.divIcon({
      className: 'shipper-icon',
      html: '<div style="transform:translate(-50%,-50%);width:36px;height:36px;border-radius:9999px;background:#16A34A;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:18px;">🛵</div>',
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    var shipperMarker = L.marker([10.7968, 106.6745], {
      icon: shipperIcon,
      zIndexOffset: 1000
    }).addTo(map);

    function createStopIcon(stop) {
      if (stop.type === 'START') {
        return L.divIcon({
          className: 'stop-start',
          html: '<div style="transform:translate(-50%,-50%);width:28px;height:28px;border-radius:9999px;background:#0F172A;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:13px;">🏠</div>',
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });
      }
      if (stop.type === 'PICKUP') {
        return L.divIcon({
          className: 'stop-pickup',
          html: '<div style="transform:translate(-50%,-50%);width:30px;height:30px;border-radius:9999px;background:#EA580C;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(234,88,12,0.45);display:flex;align-items:center;justify-content:center;font-size:14px;">📦</div>',
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        });
      }
      var num = stop.sequenceNumber || '1';
      return L.divIcon({
        className: 'stop-delivery',
        html: '<div style="transform:translate(-50%,-50%);width:28px;height:28px;border-radius:9999px;background:#2563EB;color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.45);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;">' + num + '</div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
    }

    window.setRouteStops = function(stops) {
      routeLayer.clearLayers();
      traveledPoints = [];
      traveledLine.setLatLngs([]);

      if (!stops || stops.length === 0) return;

      var latLngs = stops.map(function(s) { return [s.lat, s.lng]; });

      // Đường dự kiến nét đứt màu xanh dương
      var plannedLine = L.polyline(latLngs, {
        color: '#2563EB',
        weight: 4,
        opacity: 0.75,
        dashArray: '8, 6'
      }).addTo(routeLayer);

      // Vẽ các điểm mốc (Xuất phát -> Lấy hàng -> Giao hàng 1, 2, 3)
      stops.forEach(function(stop) {
        var m = L.marker([stop.lat, stop.lng], {
          icon: createStopIcon(stop)
        }).addTo(routeLayer);
        m.bindPopup('<b>' + stop.title + '</b><br/>' + stop.subtitle);
      });

      if (latLngs.length > 1) {
        map.fitBounds(plannedLine.getBounds(), { padding: [36, 36] });
      } else {
        map.setView(latLngs[0], 14);
      }
    };

    window.updateShipperPos = function(lat, lng, label, isStartPoint) {
      var pos = [lat, lng];
      shipperMarker.setLatLng(pos);
      shipperMarker.bindPopup('<b>🛵 Shipper</b><br/>' + label);

      if (isStartPoint) {
        traveledPoints = [pos];
      } else {
        traveledPoints.push(pos);
      }
      traveledLine.setLatLngs(traveledPoints);
      map.panTo(pos, { animate: true, duration: 0.6 });
    };
  </script>
</body>
</html>
`,
    []
  );

  // Bơm tuyến đường (Stops) mỗi khi danh sách đơn thay đổi hoặc khi WebView vừa load xong
  useEffect(() => {
    if (!mapReady || !webViewRef.current) return;
    const stopsJson = JSON.stringify(stops);
    const js = `window.setRouteStops && window.setRouteStops(${stopsJson}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [stops, mapReady]);

  // Cập nhật tọa độ xe 🛵 di chuyển mượt mỗi khi GPS Simulator đổi bước
  useEffect(() => {
    if (!mapReady || !webViewRef.current) return;
    const isStart =
      stops.length > 0 &&
      Math.abs(currentLat - stops[0].lat) < 0.00001 &&
      Math.abs(currentLng - stops[0].lng) < 0.00001;
    const safeLabel = JSON.stringify(currentLabel || '');
    const js = `window.updateShipperPos && window.updateShipperPos(${currentLat}, ${currentLng}, ${safeLabel}, ${isStart}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [currentLat, currentLng, currentLabel, mapReady, stops]);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, { height }, styles.webFallback]}>
        <Text style={styles.webFallbackText}>
          Bản đồ trực quan tối ưu cho Android / iOS Emulator
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]}>
      <MapWebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: mapHtml }}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        onLoadEnd={() => setMapReady(true)}
        style={styles.webview}
      />
      {!mapReady && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải bản đồ tuyến đường...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(248, 250, 252, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  webFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  webFallbackText: {
    color: '#475569',
    fontSize: 13,
  },
});
