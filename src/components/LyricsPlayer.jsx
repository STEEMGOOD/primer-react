import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import './LyricsPlayer.css';

function formatTime(timeInSeconds) {
  if (!Number.isFinite(timeInSeconds) || timeInSeconds < 0) {
    return '0:00';
  }

  const minutes = Math.floor(timeInSeconds / 60);
  const seconds = Math.floor(timeInSeconds % 60)
    .toString()
    .padStart(2, '0');

  return `${minutes}:${seconds}`;
}

function findCurrentWordIndex(words, currentTime) {
  if (!words.length || currentTime < words[0].time) {
    return -1;
  }

  let low = 0;
  let high = words.length - 1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);

    if (words[middle].time <= currentTime) {
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return high;
}

function groupWordsByLine(wordLyrics, totalLines) {
  const groupedWords = Array.from({ length: totalLines }, () => []);

  wordLyrics.forEach((word) => {
    if (groupedWords[word.lineIndex]) {
      groupedWords[word.lineIndex].push(word);
    }
  });

  return groupedWords;
}

function getWordVisualState(word, currentTime, activeWordId) {
  if (currentTime >= word.time - 0.02) {
    if (word.id === activeWordId && currentTime < word.end + 0.06) {
      return 'active';
    }

    return 'revealed';
  }

  if (currentTime >= word.time - 0.18 && currentTime < word.time - 0.02) {
    return 'incoming';
  }

  return 'hidden';
}

function getWordAnimation(state) {
  if (state === 'active') {
    return {
      opacity: 1,
      y: 0,
      scale: 1.02,
    };
  }

  if (state === 'revealed') {
    return {
      opacity: 0.9,
      y: 0,
      scale: 0.995,
    };
  }

  if (state === 'incoming') {
    return {
      opacity: 0.16,
      y: 8,
      scale: 0.98,
    };
  }

  return {
    opacity: 0,
    y: 12,
    scale: 0.97,
  };
}

function getWordTransition(state) {
  const spring = {
    type: 'spring',
    stiffness: state === 'active' ? 320 : 270,
    damping: state === 'active' ? 24 : 28,
    mass: 0.62,
  };

  return {
    opacity: {
      duration: state === 'incoming' ? 0.24 : 0.18,
      ease: [0.22, 1, 0.36, 1],
    },
    y: spring,
    scale: spring,
  };
}

function createHeartParticle(id, mood) {
  const paletteByMood = {
    love: ['#ffd9e5', '#ffc7d7', '#fff3f7', '#ffe4eb'],
    sunset: ['#ffe3d2', '#ffd3bf', '#fff3ea', '#ffe8dd'],
    fire: ['#ffd8c4', '#ffccb7', '#fff1e9', '#ffe0d0'],
    storm: ['#f4efff', '#eef7ff', '#dde8f8', '#f7eff5'],
    night: ['#fff1ea', '#f6e5e0', '#fff8f4', '#f0e8ef'],
  };

  const colors = paletteByMood[mood] ?? paletteByMood.night;

  return {
    id,
    left: 4 + Math.random() * 92,
    size: 68 + Math.random() * (mood === 'love' ? 52 : 40),
    duration: 5.6 + Math.random() * 2.1,
    drift: -54 + Math.random() * 108,
    opacity: 0.48 + Math.random() * 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
    blur: 0.02 + Math.random() * 0.14,
    exitTop: -34 - Math.random() * 26,
  };
}

function getMood(song) {
  return song.mood ?? 'night';
}

export default function LyricsPlayer({ songs, initialSongIndex = 0 }) {
  const audioRef = useRef(null);
  const animationFrameRef = useRef(null);
  const heartTimerRef = useRef(null);
  const heartIdRef = useRef(0);

  const [selectedSongIndex, setSelectedSongIndex] = useState(initialSongIndex);
  const [isLibraryView, setIsLibraryView] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hearts, setHearts] = useState([]);

  const currentSong = songs[selectedSongIndex];
  const mood = getMood(currentSong);
  const wordsByLine = useMemo(
    () => groupWordsByLine(currentSong.wordLyrics, currentSong.lyrics.length),
    [currentSong.wordLyrics, currentSong.lyrics.length]
  );
  const currentWordIndex = useMemo(
    () => findCurrentWordIndex(currentSong.wordLyrics, currentTime),
    [currentSong.wordLyrics, currentTime]
  );
  const currentWord = currentWordIndex >= 0 ? currentSong.wordLyrics[currentWordIndex] : null;
  const currentLineIndex = currentWord?.lineIndex ?? -1;
  const currentWords = currentLineIndex >= 0 ? wordsByLine[currentLineIndex] ?? [] : [];
  const activeWordId = currentWord?.id ?? null;
  const previousLines = useMemo(
    () =>
      currentLineIndex > 0
        ? currentSong.lyrics.slice(Math.max(0, currentLineIndex - 5), currentLineIndex)
        : [],
    [currentSong.lyrics, currentLineIndex]
  );
  const previousLine = currentLineIndex > 0 ? currentSong.lyrics[currentLineIndex - 1] ?? null : null;
  const currentLine = currentLineIndex >= 0 ? currentSong.lyrics[currentLineIndex] ?? null : null;
  const nextLine =
    currentLineIndex >= 0 ? currentSong.lyrics[currentLineIndex + 1] ?? null : currentSong.lyrics[0] ?? null;

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) {
      return undefined;
    }

    if (isLibraryView) {
      audio.pause();
      audio.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(false);
      return undefined;
    }

    audio.pause();
    audio.currentTime = 0;
    audio.load();
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);

    return undefined;
  }, [selectedSongIndex, isLibraryView]);

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio || isLibraryView) {
      return undefined;
    }

    if (!isPlaying) {
      audio.pause();

      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }

      return undefined;
    }

    audio.play().catch(() => {
      setIsPlaying(false);
    });

    const tick = () => {
      const preciseTime = audio.currentTime;
      setCurrentTime(preciseTime);
      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [isPlaying, isLibraryView, currentSong.file]);

  useEffect(() => {
    let cancelled = false;

    const scheduleHeart = () => {
      if (cancelled || isLibraryView) {
        return;
      }

      const id = heartIdRef.current;
      heartIdRef.current += 1;
      const particle = createHeartParticle(id, mood);

      setHearts((currentHearts) => [...currentHearts, particle]);

      window.setTimeout(() => {
        setHearts((currentHearts) => currentHearts.filter((heart) => heart.id !== id));
      }, particle.duration * 1000);

      const nextInterval = 280 + Math.random() * 520;
      heartTimerRef.current = window.setTimeout(scheduleHeart, nextInterval);
    };

    if (!isLibraryView) {
      scheduleHeart();
    }

    return () => {
      cancelled = true;

      if (heartTimerRef.current) {
        clearTimeout(heartTimerRef.current);
        heartTimerRef.current = null;
      }

      setHearts([]);
    };
  }, [isLibraryView, mood, currentSong.title]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const audio = audioRef.current;

      if (event.target instanceof HTMLElement) {
        const tagName = event.target.tagName;

        if (tagName === 'INPUT' || tagName === 'TEXTAREA' || event.target.isContentEditable) {
          return;
        }
      }

      if (event.key === 'Escape' && !isLibraryView) {
        event.preventDefault();
        setIsLibraryView(true);
        return;
      }

      if (!audio || isLibraryView) {
        return;
      }

      if (event.key === ' ') {
        event.preventDefault();
        setIsPlaying((playing) => !playing);
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        audio.currentTime = Math.min(audio.currentTime + 10, audio.duration || audio.currentTime + 10);
        setCurrentTime(audio.currentTime);
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        audio.currentTime = Math.max(audio.currentTime - 5, 0);
        setCurrentTime(audio.currentTime);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLibraryView]);

  const handleSongSelect = (index) => {
    setSelectedSongIndex(index);
    setIsLibraryView(false);
  };

  const handleSeek = (event) => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    const nextTime = Number(event.target.value);
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  return (
    <main className={`lyrics-player mood-${mood} accent-${currentSong.accent ?? 'pearl'}`}>
      <audio
        ref={audioRef}
        src={currentSong.file}
        preload="metadata"
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onEnded={() => setIsPlaying(false)}
      />

      <AnimatePresence mode="wait">
        {isLibraryView ? (
          <motion.section
            key="library"
            className="lyrics-player__library"
            initial={{ opacity: 0, scale: 0.986 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.01 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="lyrics-player__library-bg" aria-hidden="true" />
            <header className="lyrics-player__library-header">
              <p>Lyric Cinema</p>
              <h1>Elige una cancion y entra a la vista de letra.</h1>
            </header>

            <div className="lyrics-player__library-list" role="list">
              {songs.map((song, index) => (
                <motion.button
                  key={`${song.artist}-${song.title}`}
                  type="button"
                  className="lyrics-player__library-song"
                  onClick={() => handleSongSelect(index)}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.99 }}
                >
                  <span className="lyrics-player__library-index">{String(index + 1).padStart(2, '0')}</span>
                  <div className="lyrics-player__library-copy">
                    <strong>{song.title}</strong>
                    <span>{song.artist}</span>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.section>
        ) : (
          <motion.section
            key={currentSong.title}
            className="lyrics-player__viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.36, ease: 'easeOut' }}
          >
            <div className="lyrics-player__ambient" aria-hidden="true">
              <div className="lyrics-player__frame" />
              <div className="lyrics-player__vignette" />
              <div className="lyrics-player__halo lyrics-player__halo--left" />
              <div className="lyrics-player__halo lyrics-player__halo--right" />
              <div className="lyrics-player__curtain lyrics-player__curtain--left" />
              <div className="lyrics-player__curtain lyrics-player__curtain--right" />
              <div className="lyrics-player__orb lyrics-player__orb--top" />
              <div className="lyrics-player__orb lyrics-player__orb--bottom" />
              <div className="lyrics-player__grain" />

              {hearts.map((heart) => (
                <motion.span
                  key={heart.id}
                  className="lyrics-player__heart"
                  style={{
                    left: `${heart.left}%`,
                    width: `${heart.size}px`,
                    height: `${heart.size}px`,
                    color: heart.color,
                    filter: `blur(${heart.blur}px)`,
                  }}
                  initial={{ y: '112vh', opacity: 0, x: 0, scale: 0.8 }}
                  animate={{
                    y: `${heart.exitTop}vh`,
                    opacity: [0, heart.opacity * 0.72, heart.opacity, 0],
                    x: [0, heart.drift * 0.28, heart.drift, heart.drift * 0.46],
                    scale: [0.74, 1.03, 1.08, 0.92],
                    rotate: [-12, 0, 14, -6],
                  }}
                  transition={{
                    duration: heart.duration,
                    ease: 'easeInOut',
                  }}
                >
                  <span className="lyrics-player__heart-shape" aria-hidden="true" />
                </motion.span>
              ))}
            </div>

            <button type="button" className="lyrics-player__back" onClick={() => setIsLibraryView(true)}>
              Volver
            </button>

            <section className="lyrics-player__lyric-stage">
              <motion.div
                className="lyrics-player__lyric-scene"
                initial={{ opacity: 0, y: 10, scale: 0.996 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="lyrics-player__history" aria-hidden="true">
                  {previousLines.length ? (
                    previousLines.map((line) => (
                      <p key={line.id} className="lyrics-player__history-line">
                        {line.text || ' '}
                      </p>
                    ))
                  ) : (
                    <p className="lyrics-player__history-line">{previousLine?.text || ' '}</p>
                  )}
                </div>

                <div className="lyrics-player__current-line" aria-live="polite">
                  <AnimatePresence initial={false} mode="sync">
                    {currentWords.length ? (
                      <motion.div
                        key={currentLine?.id ?? `${currentSong.title}-intro`}
                        className="lyrics-player__current-line-track"
                        initial={{ opacity: 0, y: 16, scale: 0.986, filter: 'blur(8px)' }}
                        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, y: -12, scale: 0.99, filter: 'blur(6px)' }}
                        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {currentWords.map((word) => {
                          const state = getWordVisualState(word, currentTime, activeWordId);

                          return (
                            <motion.span
                              key={word.id}
                              className={`lyrics-player__word is-${state}`}
                              initial={false}
                              animate={getWordAnimation(state)}
                              transition={getWordTransition(state)}
                            >
                              {word.word}
                            </motion.span>
                          );
                        })}
                      </motion.div>
                    ) : (
                      <motion.span
                        key={`${currentSong.title}-intro`}
                        className="lyrics-player__intro-copy"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                      >
                        {currentSong.title}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                <p className="lyrics-player__next-line">{nextLine?.text || currentSong.artist}</p>
              </motion.div>
            </section>

            <footer className="lyrics-player__status">
              <div className="lyrics-player__status-copy">
                <span>Se esta reproduciendo</span>
                <strong>{currentSong.title}</strong>
                <small>{currentSong.artist}</small>
              </div>

              <div className="lyrics-player__status-controls">
                <button type="button" onClick={() => setIsPlaying((playing) => !playing)}>
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const audio = audioRef.current;

                    if (!audio) {
                      return;
                    }

                    audio.currentTime = Math.max(audio.currentTime - 5, 0);
                    setCurrentTime(audio.currentTime);
                  }}
                >
                  -5s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const audio = audioRef.current;

                    if (!audio) {
                      return;
                    }

                    audio.currentTime = Math.min(audio.currentTime + 10, audio.duration || audio.currentTime + 10);
                    setCurrentTime(audio.currentTime);
                  }}
                >
                  +10s
                </button>
                <span className="lyrics-player__status-time">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <input
                type="range"
                min="0"
                max={duration || 0}
                step="0.01"
                value={currentTime}
                onChange={handleSeek}
                className="lyrics-player__progress"
                aria-label="Progreso de la cancion"
              />
            </footer>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
