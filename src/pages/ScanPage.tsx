import { BLEDevice, BLEServiceInfo } from '../services/BLEManager';

interface ScanPageProps {
  savedDevice: BLEDevice | null;
  savedDiscoveryInfo: BLEServiceInfo[];
  scannedDevices: BLEDevice[];
  isAutoConnecting: boolean;
  errorMessage: string;
  onScan: () => void;
  onConnectSavedDevice: () => void;
  onConnectNewDevice: (device: BLEDevice) => void;
}

export function ScanPage({
  savedDevice,
  savedDiscoveryInfo,
  scannedDevices,
  isAutoConnecting,
  errorMessage,
  onScan,
  onConnectSavedDevice,
  onConnectNewDevice,
}: ScanPageProps) {
  return (
    <section className="discovery-panel">
      <h2>デバイスをスキャン</h2>

      {savedDevice && savedDiscoveryInfo.length > 0 && (
        <div className="device-list">
          <h3>💾 保存済みデバイス</h3>
          <div className="devices">
            <div className="device-item saved-device" onClick={onConnectSavedDevice}>
              <div className="device-name">⭐ {savedDevice.name}</div>
              <div className="device-badge">前回接続したデバイス · クリックで接続</div>
            </div>
          </div>
        </div>
      )}

      <button onClick={onScan} className="btn btn-primary">
        🔍 BLEスキャン開始
      </button>

      {scannedDevices.length > 0 && (
        <div className="device-list">
          <h3>見つかったデバイス ({scannedDevices.length})</h3>
          <div className="devices">
            {scannedDevices.map((device) => (
              <div
                key={device.address}
                className="device-item"
                onClick={() => onConnectNewDevice(device)}
              >
                <div className="device-name">{device.name || 'Unknown'}</div>
                {device.rssi && <div className="device-rssi">信号: {device.rssi}dBm</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {isAutoConnecting && (
        <div className="services-list">
          <h3>🔄 デバイスに接続中...</h3>
          <p>サービス探索＆デバイスセレクタを表示しています。</p>
          <div className="loading-spinner"></div>
        </div>
      )}

      {errorMessage && (
        <div className="error-box">
          <p className="error-text">⚠️ {errorMessage}</p>
        </div>
      )}
    </section>
  );
}
