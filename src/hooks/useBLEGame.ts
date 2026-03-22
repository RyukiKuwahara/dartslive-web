import { useState, useCallback, useEffect, useRef } from 'react';
import {
  BLEManager,
  DartThrowData,
  BLEDevice,
  BLEServiceInfo,
  SavedDeviceInfo,
} from '../services/BLEManager';
import {
  GameManager,
  GameConfig,
  GameState,
  FinishRule,
  BustRule,
} from '../services/GameManager';
import { GameHistoryStore } from '../services/GameHistoryStore';
import { parseDartLabel } from '../utils/parseDartLabel';

export type AppMode = 'scanning' | 'game-setup' | 'playing' | 'game-over';

export interface BLEGameHook {
  mode: AppMode;
  isAutoConnecting: boolean;
  errorMessage: string;
  currentDart: DartThrowData | null;
  dartHistory: DartThrowData[];
  gameState: GameState | null;

  selectedGameMode: number;
  setSelectedGameMode: (v: number) => void;
  selectedFinishRule: FinishRule;
  setSelectedFinishRule: (v: FinishRule) => void;
  selectedBustRule: BustRule;
  setSelectedBustRule: (v: BustRule) => void;

  scannedDevices: BLEDevice[];
  savedDevice: BLEDevice | null;
  savedDiscoveryInfo: BLEServiceInfo[];
  currentDevice: BLEDevice | null;

  onScan: () => Promise<void>;
  onConnectSavedDevice: () => Promise<void>;
  onConnectNewDevice: (device: BLEDevice) => Promise<void>;
  onForgetDevice: () => Promise<void>;
  onStartGame: () => void;
  onTestDartThrow: (dartData: { points: number; label: string }) => void;
  onResetGame: () => void;
  onDisconnect: () => Promise<void>;
}

export function useBLEGame(): BLEGameHook {
  const [bleManager] = useState(() => new BLEManager());
  const [gameManager, setGameManager] = useState<GameManager | null>(null);
  const [mode, setMode] = useState<AppMode>('scanning');
  const [isConnected, setIsConnected] = useState(false);
  const [isAutoConnecting, setIsAutoConnecting] = useState(false);
  const [currentDart, setCurrentDart] = useState<DartThrowData | null>(null);
  const [dartHistory, setDartHistory] = useState<DartThrowData[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const gameSavedRef = useRef(false);

  const [selectedGameMode, setSelectedGameMode] = useState<number>(501);
  const [selectedFinishRule, setSelectedFinishRule] = useState<FinishRule>('any');
  const [selectedBustRule, setSelectedBustRule] = useState<BustRule>('reset-round');

  const [scannedDevices, setScannedDevices] = useState<BLEDevice[]>([]);
  const [savedDevice, setSavedDevice] = useState<BLEDevice | null>(null);
  const [savedDiscoveryInfo, setSavedDiscoveryInfo] = useState<BLEServiceInfo[]>([]);
  const [currentDevice, setCurrentDevice] = useState<BLEDevice | null>(null);

  // 起動時に保存済みデバイス確認
  useEffect(() => {
    const saved = bleManager.getSavedDevice();
    if (!saved) return;
    setSavedDevice({ name: saved.name, address: saved.address, device: null as any });
    setSavedDiscoveryInfo([{
      uuid: saved.serviceUUID,
      characteristics: [{ uuid: saved.characteristicUUID, properties: ['notify'] }],
    }]);
  }, [bleManager]);

  // ゲーム開始時にBLEリスナー登録
  useEffect(() => {
    if (!gameManager) return;
    const onDart = (data: DartThrowData) => {
      const dart: DartThrowData = { ...data, remainingScoreBefore: gameManager.getRemainingScore() };
      setCurrentDart(dart);
      setDartHistory(prev => [dart, ...prev]);
      gameManager.recordDart(data.points, data.label);
      setGameState({ ...gameManager.getState() });
    };
    bleManager.onDartThrow(onDart);
    return () => { bleManager.offDartThrow(onDart); };
  }, [gameManager, bleManager]);

  // ゲーム完了検知
  useEffect(() => {
    if (gameState?.isFinished && mode === 'playing') setMode('game-over');
  }, [gameState, mode]);

  // ゲーム履歴保存（1回だけ）
  useEffect(() => {
    if (mode === 'game-over' && gameState && dartHistory.length > 0 && !gameSavedRef.current) {
      GameHistoryStore.saveGame({
        playedAt: Date.now(),
        config: gameState.config,
        darts: dartHistory,
        totalRounds: gameState.roundHistory.length,
        isFinished: gameState.isFinished,
      });
      gameSavedRef.current = true;
    }
  }, [mode, gameState, dartHistory]);

  // クリーンアップ
  useEffect(() => {
    return () => { if (isConnected) bleManager.disconnect(); };
  }, [bleManager, isConnected]);

  /** BLE 接続の共通処理 */
  const connectToDevice = useCallback(async (device: BLEDevice, services: BLEServiceInfo[]) => {
    setErrorMessage('');
    setIsAutoConnecting(true);
    try {
      const btDevice = await navigator.bluetooth.requestDevice({
        filters: [{ name: device.name }],
        optionalServices: bleManager.getCommonServiceUUIDs(),
      });
      const connectedDevice = { ...device, device: btDevice };
      await bleManager.connectToDevice(connectedDevice, services);
      setIsConnected(true);
      setCurrentDevice(connectedDevice);
      const savedInfo: SavedDeviceInfo = {
        name: connectedDevice.name,
        address: connectedDevice.address,
        serviceUUID: services[0]?.uuid ?? '',
        characteristicUUID: services[0]?.characteristics[0]?.uuid ?? '',
      };
      bleManager.saveDevice(savedInfo);
      setMode('game-setup');
    } catch (error) {
      const msg = error instanceof Error
        ? error.message === 'The user cancelled the requestDevice() call.'
          ? 'デバイスの選択がキャンセルされました'
          : error.message
        : '不明なエラー';
      setErrorMessage(`接続エラー: ${msg}`);
    } finally {
      setIsAutoConnecting(false);
    }
  }, [bleManager]);

  const onScan = useCallback(async () => {
    try {
      setErrorMessage('');
      const devices = await bleManager.scan();
      setScannedDevices(devices);
    } catch (error) {
      setErrorMessage(`スキャンエラー: ${error instanceof Error ? error.message : '不明なエラー'}`);
    }
  }, [bleManager]);

  const onConnectSavedDevice = useCallback(async () => {
    if (!savedDevice || !savedDiscoveryInfo.length) return;
    await connectToDevice(savedDevice, savedDiscoveryInfo);
  }, [savedDevice, savedDiscoveryInfo, connectToDevice]);

  const onConnectNewDevice = useCallback(async (device: BLEDevice) => {
    setErrorMessage('');
    setIsAutoConnecting(true);
    try {
      const services = await bleManager.discoverServices(device);
      await connectToDevice(device, services);
    } catch (error) {
      setErrorMessage(`エラー: ${error instanceof Error ? error.message : '不明なエラー'}`);
      setIsAutoConnecting(false);
    }
  }, [bleManager, connectToDevice]);

  const onForgetDevice = useCallback(async () => {
    await bleManager.disconnect();
    bleManager.clearSavedDevice();
    setIsConnected(false);
    setMode('scanning');
    setSavedDevice(null);
    setSavedDiscoveryInfo([]);
    setCurrentDevice(null);
    setGameManager(null);
    setGameState(null);
    setErrorMessage('');
  }, [bleManager]);

  const onDisconnect = useCallback(async () => {
    await bleManager.disconnect();
    setIsConnected(false);
    setMode('scanning');
    setCurrentDevice(null);
    setGameManager(null);
    setGameState(null);
  }, [bleManager]);

  const onStartGame = useCallback(() => {
    const config: GameConfig = {
      initialScore: selectedGameMode,
      finishRule: selectedFinishRule,
      bustRule: selectedBustRule,
    };
    const mgr = new GameManager(config);
    setGameManager(mgr);
    setGameState(mgr.getState());
    setCurrentDart(null);
    setDartHistory([]);
    gameSavedRef.current = false;
    setMode('playing');
  }, [selectedGameMode, selectedFinishRule, selectedBustRule]);

  const onTestDartThrow = useCallback((dartData: { points: number; label: string }) => {
    if (!gameManager) return;
    const { segmentNumber, layerType } = parseDartLabel(dartData.label);
    const dart: DartThrowData = {
      points: dartData.points,
      label: dartData.label,
      rawId: 0,
      timestamp: new Date(),
      segmentNumber,
      layerType,
      quadrant: segmentNumber !== undefined ? segmentNumber - 1 : undefined,
      remainingScoreBefore: gameManager.getRemainingScore(),
      rawBytes: undefined,
    };
    setCurrentDart(dart);
    setDartHistory(prev => [dart, ...prev]);
    gameManager.recordDart(dart.points, dart.label);
    setGameState({ ...gameManager.getState() });
  }, [gameManager]);

  const onResetGame = useCallback(() => {
    setMode('game-setup');
    setGameManager(null);
    setGameState(null);
    setCurrentDart(null);
    setDartHistory([]);
  }, []);

  return {
    mode,
    isAutoConnecting,
    errorMessage,
    currentDart,
    dartHistory,
    gameState,
    selectedGameMode,
    setSelectedGameMode,
    selectedFinishRule,
    setSelectedFinishRule,
    selectedBustRule,
    setSelectedBustRule,
    scannedDevices,
    savedDevice,
    savedDiscoveryInfo,
    currentDevice,
    onScan,
    onConnectSavedDevice,
    onConnectNewDevice,
    onForgetDevice,
    onStartGame,
    onTestDartThrow,
    onResetGame,
    onDisconnect,
  };
}
