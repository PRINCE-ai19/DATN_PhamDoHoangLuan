import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';

const MapWebView = WebView as unknown as React.ComponentType<any>;

interface CustomerTrackingMapProps {
  shipperLat: number;
  shipperLng: number;
  pickupLat: number;
  pickupLng: number;
  deliveryLat: number;
  deliveryLng: number;
}

export const CustomerTrackingMap: React.FC<CustomerTrackingMapProps> = ({
  shipperLat,
  shipperLng,
  pickupLat,
  pickupLng,
  deliveryLat,
  deliveryLng,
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
    html, body, #map { margin:0; padding:0; width:100%; height:100%; overflow:hidden; }
    .leaflet-control-attribution { display: none !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${shipperLat}, ${shipperLng}], 15);
    L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
    }).addTo(map);

    var halo = L.circle([${shipperLat}, ${shipperLng}], {
      radius: 250, color: '#F59E0B', weight: 1, fillColor: '#FCD34D', fillOpacity: 0.35
    }).addTo(map);

    var shipperIcon = L.divIcon({
      className: 'shipper',
      html: '<div style="transform:translate(-50%,-50%);width:38px;height:38px;border-radius:19px;background:#16A34A;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:19px;">🛵</div>',
      iconSize: [0,0], iconAnchor: [0,0]
    });

    var shipperMarker = L.marker([${shipperLat}, ${shipperLng}], { icon: shipperIcon, zIndexOffset: 1000 }).addTo(map);

    var pickupIcon = L.divIcon({
      className: 'pickup',
      html: '<div style="transform:translate(-50%,-50%);width:28px;height:28px;border-radius:14px;background:#14B8A6;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:13px;">📦</div>',
      iconSize: [0,0], iconAnchor: [0,0]
    });
    var deliveryIcon = L.divIcon({
      className: 'delivery',
      html: '<div style="transform:translate(-50%,-50%);width:28px;height:28px;border-radius:14px;background:#EA580C;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:13px;">📍</div>',
      iconSize: [0,0], iconAnchor: [0,0]
    });

    L.marker([${pickupLat}, ${pickupLng}], { icon: pickupIcon }).bindPopup('Điểm nhận hàng').addTo(map);
    L.marker([${deliveryLat}, ${deliveryLng}], { icon: deliveryIcon }).bindPopup('Điểm giao hàng').addTo(map);

    window.moveShipper = function(lat, lng) {
      var pos = [lat, lng];
      shipperMarker.setLatLng(pos);
      halo.setLatLng(pos);
      map.panTo(pos, { animate: true, duration: 0.5 });
    };
  </script>
</body>
</html>
`,
    [pickupLat, pickupLng, deliveryLat, deliveryLng]
  );

  useEffect(() => {
    if (!ready || !webViewRef.current) return;
    webViewRef.current.injectJavaScript(
      `window.moveShipper && window.moveShipper(${shipperLat}, ${shipperLng}); true;`
    );
  }, [shipperLat, shipperLng, ready]);

  return (
    <View style={{ flex: 1, backgroundColor: '#E2E8F0' }}>
      <MapWebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setReady(true)}
        style={{ flex: 1 }}
      />
      {!ready && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#0D9488" />
          <Text style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>
            Đang tải bản đồ theo dõi tài xế...
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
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
