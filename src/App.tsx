import { useState } from 'react';
import { useBLEGame } from './hooks/useBLEGame';
import { ScanPage } from './pages/ScanPage';
import { GameSetupPage } from './pages/GameSetupPage';
import { PlayingPage } from './pages/PlayingPage';
import { GameOverPage } from './pages/GameOverPage';
import { OptionsModal } from './components/OptionsModal';
import './App.css';

function App() {
  const game = useBLEGame();
  const [showOptions, setShowOptions] = useState(false);

  return (
    <div className="app">
      <header className="header">
        <h1>🎯 DARTSLIVE WEB</h1>
      </header>

      <main className="main-content">
        {game.mode === 'scanning' && (
          <ScanPage
            savedDevice={game.savedDevice}
            savedDiscoveryInfo={game.savedDiscoveryInfo}
            scannedDevices={game.scannedDevices}
            isAutoConnecting={game.isAutoConnecting}
            errorMessage={game.errorMessage}
            onScan={game.onScan}
            onConnectSavedDevice={game.onConnectSavedDevice}
            onConnectNewDevice={game.onConnectNewDevice}
          />
        )}

        {game.mode === 'game-setup' && (
          <GameSetupPage
            currentDevice={game.currentDevice}
            selectedGameMode={game.selectedGameMode}
            setSelectedGameMode={game.setSelectedGameMode}
            selectedFinishRule={game.selectedFinishRule}
            selectedBustRule={game.selectedBustRule}
            onStartGame={game.onStartGame}
            onForgetDevice={game.onForgetDevice}
            onShowOptions={() => setShowOptions(true)}
          />
        )}

        {game.mode === 'playing' && game.gameState && (
          <PlayingPage
            gameState={game.gameState}
            currentDart={game.currentDart}
            dartHistory={game.dartHistory}
            onTestDartThrow={game.onTestDartThrow}
            onResetGame={game.onResetGame}
            onShowOptions={() => setShowOptions(true)}
          />
        )}

        {game.mode === 'game-over' && game.gameState && (
          <GameOverPage
            gameState={game.gameState}
            dartHistory={game.dartHistory}
            onResetGame={game.onResetGame}
            onDisconnect={game.onDisconnect}
          />
        )}

        <OptionsModal
          isOpen={showOptions}
          onClose={() => setShowOptions(false)}
          mode={game.mode}
          selectedFinishRule={game.selectedFinishRule}
          setSelectedFinishRule={game.setSelectedFinishRule}
          selectedBustRule={game.selectedBustRule}
          setSelectedBustRule={game.setSelectedBustRule}
        />
      </main>
    </div>
  );
}

export default App;
