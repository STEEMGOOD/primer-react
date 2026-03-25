import LyricsPlayer from './components/LyricsPlayer';
import { songs } from './data/songs';

function App() {
  return <LyricsPlayer songs={songs} initialSongIndex={0} />;
}

export default App;
