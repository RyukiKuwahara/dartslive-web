/**
 * BLE通信モジュール
 * DARTSLIVE Home Bluetooth接続・データ受信
 * スキャン・探索機能付き
 */

export interface DartThrowData {
  points: number;
  label: string;
  rawId: number;
  timestamp: Date;
  segmentNumber?: number;  // 1-20 ダーツボード番号
  layerType?: 'inner-single' | 'triple' | 'outer-single' | 'double' | 'inner-bull' | 'outer-bull' | 'out';
  quadrant?: number;  // 位置情報用: 0-19 (セグメント1-20に対応)
  remainingScoreBefore?: number;  // 投下前の残り点数
  rawBytes?: {  // プロトコル分析用
    byte0: number;
    byte1: number;
    byte3?: number;
    byte4?: number;
  };
}

export interface BLEDevice {
  name: string;
  address: string;
  rssi?: number;
  device: BluetoothDevice;
  advertisedServices?: string[];
}

export interface BLECharacteristicInfo {
  uuid: string;
  properties: string[];
}

export interface BLEServiceInfo {
  uuid: string;
  characteristics: BLECharacteristicInfo[];
}

export interface BLEConfig {
  targetDeviceAddr?: string;
}

export interface SavedDeviceInfo {
  name: string;
  address: string;
  serviceUUID: string;
  characteristicUUID: string;
}

export class BLEManager {
  private device: BluetoothDevice | null = null;
  private gattServer: BluetoothRemoteGATTServer | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private isConnected = false;
  private listeners: ((data: DartThrowData) => void)[] = [];
  private scanListeners: ((devices: BLEDevice[]) => void)[] = [];
  private isScanning = false;

  constructor() {}

  /**
   * スキャン状態を取得
   */
  getIsScanning(): boolean {
    return this.isScanning;
  }

  /**
   * スキャン結果のリスナーを登録
   */
  onScanResult(callback: (devices: BLEDevice[]) => void): void {
    this.scanListeners.push(callback);
  }

  /**
   * BLEデバイスをスキャン
   */
  async scan(): Promise<BLEDevice[]> {
    try {
      this.isScanning = true;
      console.log('🔍 BLEスキャン開始...');

      // デバイスをリクエスト（requestDeviceを複数回呼び出す方法）
      // または、Web Bluetooth Scanning APIを使用（実装ブラウザ依存）
      // 今回は、requestDeviceを使用して、複数回デバイス選択できるようにします

      // Note: Web Bluetooth APIの制限により、requestDeviceは一度に1つのデバイスのみ返します
      // 複数スキャンの場合は、複数回呼び出す必要があります
      // ここでは、ユーザーに複数デバイスを選択させる仕様にします

      const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: 'DARTSLIVE' }],
        optionalServices: this.getCommonServiceUUIDs(),
      });

      const devices = await this.buildDeviceInfo([device]);
      this.scanListeners.forEach((listener) => listener(devices));

      console.log(`✅ スキャン完了: ${devices.length}件のデバイスを検出`);
      return devices;
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        console.log('⚠️ キャンセルされました');
      } else {
        console.error('❌ スキャンエラー:', error);
      }
      return [];
    } finally {
      this.isScanning = false;
    }
  }

  /**
   * デバイス情報を構築
   */
  private async buildDeviceInfo(devices: BluetoothDevice[]): Promise<BLEDevice[]> {
    const bleDevices: BLEDevice[] = [];

    for (const device of devices) {
      const bleDevice: BLEDevice = {
        name: device.name || 'Unknown Device',
        address: device.id,
        device: device,
      };
      bleDevices.push(bleDevice);
    }

    return bleDevices;
  }

  /**
   * 一般的なサービスUUIDのリスト
   * requestDeviceで検出するためのオプショナルサービス
   */
  getCommonServiceUUIDs(): string[] {
    return [
      '0000180a-0000-1000-8000-00805f9b34fb', // Device Information Service
      '0000180d-0000-1000-8000-00805f9b34fb', // Heart Rate Service
      '0000183a-0000-1000-8000-00805f9b34fb', // Environment Sensing Service
      '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART Service
    ];
  }

  /**
   * 特定のデバイスのサービス情報を探索
   */
  async discoverServices(device: BLEDevice): Promise<BLEServiceInfo[]> {
    try {
      console.log(`🔍 ${device.name} のサービスを探索中...`);

      // デバイスを保存
      this.device = device.device;

      // GATT サーバーに接続（接続を保持）
      const gatt = await this.device.gatt?.connect();
      if (!gatt) throw new Error('GATT接続失敗');
      this.gattServer = gatt;

      // 利用可能な全サービスを取得
      const services = await this.gattServer.getPrimaryServices();
      const serviceInfos: BLEServiceInfo[] = [];

      for (const service of services) {
        const characteristics = await service.getCharacteristics();
        const charInfos: BLECharacteristicInfo[] = characteristics.map((char: BluetoothRemoteGATTCharacteristic) => ({
          uuid: char.uuid,
          properties: this.getCharacteristicProperties(char),
        }));

        serviceInfos.push({
          uuid: service.uuid,
          characteristics: charInfos,
        });
      }

      console.log(`✅ 探索完了: ${serviceInfos.length}個のサービスを検出（接続を保持）`);
      // ⚠️  GATT接続は保持 - connectToDevice()で使用する

      return serviceInfos;
    } catch (error) {
      console.error('❌ サービス探索エラー:', error);
      throw error;
    }
  }

  /**
   * キャラクタリスティックのプロパティを取得
   */
  private getCharacteristicProperties(char: BluetoothRemoteGATTCharacteristic): string[] {
    const props: string[] = [];

    if (char.properties.read) props.push('read');
    if (char.properties.write) props.push('write');
    if (char.properties.writeWithoutResponse) props.push('writeWithoutResponse');
    if (char.properties.notify) props.push('notify');
    if (char.properties.indicate) props.push('indicate');

    return props;
  }

  /**
   * BLEデバイスに接続（スキャン結果から選択）
   * 探索済みのサービス情報から自動的に適切なキャラクタリスティックを使用
   */
  async connectToDevice(
    device: BLEDevice,
    serviceInfos?: BLEServiceInfo[],
    serviceUUID?: string,
    characteristicUUID?: string
  ): Promise<void> {
    try {
      // デバイスとGATT接続の確認
      if (!this.device) this.device = device.device;
      
      // discoverServices で既に接続されている場合は使用、なければ新規接続
      let server = this.gattServer;
      if (!server || !server.connected) {
        this.device = device.device;
        const gatt = await this.device.gatt?.connect();
        if (!gatt) throw new Error('GATT server not found');
        server = gatt;
        this.gattServer = gatt;
      }

      // 接続用のサービス/キャラクタリスティックを決定
      let targetServiceUUID = serviceUUID;
      let targetCharacteristicUUID = characteristicUUID;

      // UUIDが明示的に指定されていない場合は、探索情報から自動選択
      if (!targetServiceUUID && serviceInfos && serviceInfos.length > 0) {
        // notifyプロパティを持つキャラクタリスティックを探す
        for (const service of serviceInfos) {
          const notifyChar = service.characteristics.find((c) => c.properties.includes('notify'));
          if (notifyChar) {
            targetServiceUUID = service.uuid;
            targetCharacteristicUUID = notifyChar.uuid;
            break;
          }
        }
      }

      if (!targetServiceUUID || !targetCharacteristicUUID) {
        throw new Error('通知可能なキャラクタリスティックが見つかりません');
      }

      // サービスを取得
      const primaryService = await server.getPrimaryService(targetServiceUUID);

      // キャラクタリスティックを取得
      this.characteristic = await primaryService.getCharacteristic(targetCharacteristicUUID);

      // 通知の受信を開始
      await this.characteristic.startNotifications();
      this.characteristic.addEventListener('characteristicvaluechanged', this.handleDataReceived);

      this.isConnected = true;
      console.log(`✅ BLE接続完了: ${device.name}`);
    } catch (error) {
      console.error('❌ BLE接続エラー:', error);
      throw error;
    }
  }

  /**
   * 設定されたUUIDで自動接続（使用非推奨）
   * スキャン・探索・選択を通じた接続を推奨
   */
  async connect(): Promise<void> {
    throw new Error('自動接続は削除されました。scan() → discoverServices() → connectToDevice() のフローを使用してください');
  }

  /**
   * BLE接続を切断
   */
  async disconnect(): Promise<void> {
    if (this.characteristic) {
      try {
        await this.characteristic.stopNotifications();
        this.characteristic.removeEventListener('characteristicvaluechanged', this.handleDataReceived);
      } catch (error) {
        console.error('通知の停止に失敗:', error);
      }
    }

    if (this.device?.gatt?.connected) {
      this.device.gatt.disconnect();
    }

    // GATT接続もクリア
    this.gattServer = null;
    this.device = null;
    this.isConnected = false;
    console.log('✅ BLE接続を切断');
  }

  /**
   * 受信データに対するリスナーを登録
   */
  onDartThrow(callback: (data: DartThrowData) => void): void {
    this.listeners.push(callback);
  }

  /**
   * 受信データに対するリスナーを削除
   * callback指定時はそのリスナーのみ、省略時は全削除
   */
  offDartThrow(callback?: (data: DartThrowData) => void): void {
    if (callback) {
      this.listeners = this.listeners.filter(l => l !== callback);
    } else {
      this.listeners = [];
    }
  }

  /**
   * 接続状態を取得
   */
  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  /**
   * 保存されたデバイス情報を取得
   */
  getSavedDevice(): SavedDeviceInfo | null {
    try {
      const saved = localStorage.getItem('dartslive-device');
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.warn('保存されたデバイス情報の読込に失敗:', error);
      return null;
    }
  }

  /**
   * デバイス情報をローカルストレージに保存
   */
  saveDevice(device: SavedDeviceInfo): void {
    try {
      localStorage.setItem('dartslive-device', JSON.stringify(device));
      console.log('✅ デバイス情報を保存:', device.name);
    } catch (error) {
      console.warn('デバイス情報の保存に失敗:', error);
    }
  }

  /**
   * 保存されたデバイス情報を削除
   */
  clearSavedDevice(): void {
    try {
      localStorage.removeItem('dartslive-device');
      console.log('✅ 保存されたデバイス情報を削除');
    } catch (error) {
      console.warn('デバイス情報の削除に失敗:', error);
    }
  }

  /**
   * ダーツの点数と説明をデコード
   * byte[2]のIDから点数を計算
   */
  private decodeDarts(id: number): { points: number; label: string; segmentNumber?: number; layerType?: string; quadrant?: number } {
    /**
     * ダーツボード構造（内側から外側）
     * 1. Inner Single (0x01-0x14): セグメント1-20の内側シングル　点数×1
     * 2. Outer Single (0x15-0x28): セグメント1-20の外側シングル　点数×1
     * 3. Double Ring  (0x29-0x3c): セグメント1-20のダブルリング　点数×2
     * 4. Triple Ring  (0x3d-0x50): セグメント1-20のトリプルリング　点数×3
     * 5. Bull (0x51-0x52): インナーブル(25)、アウターブル(50)
     */

    // Layer 1: Inner Single (内側シングル) (0x01-0x14)
    if (id >= 0x01 && id <= 0x14) {
      const segmentNumber = id;
      return {
        points: id,
        label: `Inner Single ${id}`,
        segmentNumber,
        layerType: 'inner-single',
        quadrant: id - 1,
      };
    }

    // Layer 2: Outer Single (外側シングル) (0x15-0x28)
    if (id >= 0x15 && id <= 0x28) {
      const segmentNumber = id - 0x14;
      return {
        points: segmentNumber,
        label: `Outer Single ${segmentNumber}`,
        segmentNumber,
        layerType: 'outer-single',
        quadrant: segmentNumber - 1,
      };
    }

    // Layer 3: Double Ring (ダブル) (0x29-0x3c)
    if (id >= 0x29 && id <= 0x3c) {
      const segmentNumber = id - 0x28;
      const points = segmentNumber * 2;
      return {
        points,
        label: `Double ${segmentNumber}`,
        segmentNumber,
        layerType: 'double',
        quadrant: segmentNumber - 1,
      };
    }

    // Layer 4: Triple Ring (トリプル) (0x3d-0x50)
    if (id >= 0x3d && id <= 0x50) {
      const segmentNumber = id - 0x3c;
      const points = segmentNumber * 3;
      return {
        points,
        label: `Triple ${segmentNumber}`,
        segmentNumber,
        layerType: 'triple',
        quadrant: segmentNumber - 1,
      };
    }

    // Center: Bull (0x51-0x52)
    if (id === 0x51) {
      return {
        points: 25,
        label: 'Single Bull',
        layerType: 'outer-bull',
      };
    }

    if (id === 0x52) {
      return {
        points: 50,
        label: 'Double Bull',
        layerType: 'inner-bull',
      };
    }

    // ミス
    return {
      points: 0,
      label: 'OUT',
      layerType: 'out',
    };
  }

  /**
   * BLEデータ受信ハンドラ
   */
  private handleDataReceived = (event: Event): void => {
    const target = event.target as BluetoothRemoteGATTCharacteristic;
    const value = target.value;

    if (!value || value.byteLength < 3) {
      console.warn('⚠️ 不完全なデータ受信:', value);
      return;
    }

    // 受信したバイト全体をログ出力
    let hexStr = '';
    for (let i = 0; i < value.byteLength; i++) {
      hexStr += value.getUint8(i).toString(16).padStart(2, '0').toUpperCase() + ' ';
    }
    console.log(`📦 受信データ (${value.byteLength}bytes): [${hexStr}]`);

    // 全バイト詳細ログ
    for (let i = 0; i < value.byteLength; i++) {
      const byte = value.getUint8(i);
      console.log(`   byte[${i}]: 0x${byte.toString(16).padStart(2, '0').toUpperCase()} (${byte}) = ${byte.toString(2).padStart(8, '0')}B`);
    }

    // byte[2]がセグメントID
    const id = value.getUint8(2);
    console.log(`🎯 セグメントID: 0x${id.toString(16).toUpperCase()} (${id})`);

    // 他のバイト情報も記録
    const byte0 = value.getUint8(0);  // 可能性: ボタン情報、フラグ
    const byte1 = value.getUint8(1);  // 可能性: カウンタ、シーケンス
    const byte3 = value.byteLength > 3 ? value.getUint8(3) : undefined;  // 可能性: 位置のX軸
    const byte4 = value.byteLength > 4 ? value.getUint8(4) : undefined;  // 可能性: 位置のY軸

    const { points, label, segmentNumber, layerType, quadrant } = this.decodeDarts(id);
    console.log(`   デコード結果: ${label} = ${points}点`);
    if (segmentNumber !== undefined) {
      console.log(`   セグメント: ${segmentNumber}, レイヤー: ${layerType}`);
    }
    console.log(`   分析: byte[0]=0x${byte0.toString(16).toUpperCase()}, byte[1]=0x${byte1.toString(16).toUpperCase()}, byte[3]=0x${(byte3 ?? 0).toString(16).toUpperCase()}, byte[4]=0x${(byte4 ?? 0).toString(16).toUpperCase()}`);

    const dartData: DartThrowData = {
      points,
      label,
      rawId: id,
      timestamp: new Date(),
      segmentNumber,
      layerType: layerType as DartThrowData['layerType'],
      quadrant,
      rawBytes: {
        byte0,
        byte1,
        byte3,
        byte4,
      },
    };

    // 全リスナーに通知
    this.listeners.forEach((listener) => listener(dartData));
  };
}
