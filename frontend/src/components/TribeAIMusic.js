import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { Music, Play, Pause, Volume2, VolumeX, Radio, Search, Heart, SkipForward, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Slider } from './ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

const TribeAIMusic = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStation, setCurrentStation] = useState(null);
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [activeGenre, setActiveGenre] = useState('pop');

  const audioRef = useRef(new Audio());

  // Curated stations by genre
  const stationsByGenre = {
    pop: [
      { name: 'PopRadio', url: 'https://streams.radiobob.de/bob-poprock/mp3-192', country: 'Germany', genre: 'Pop' },
      { name: 'Top 40 Hits', url: 'https://stream.1a-webradio.de/saw-deutsch/', country: 'Germany', genre: 'Pop' },
      { name: 'Heart FM', url: 'https://media-ssl.musicradio.com/HeartLondon', country: 'UK', genre: 'Pop' }
    ],
    rock: [
      { name: 'Radio Bob Rock', url: 'https://streams.radiobob.de/bob-national/mp3-192', country: 'Germany', genre: 'Rock' },
      { name: 'Classic Rock FM', url: 'https://stream.klassikradio.de/live/mp3-192', country: 'Germany', genre: 'Rock' },
      { name: 'Rock Antenne', url: 'https://stream.rockantenne.de/rockantenne', country: 'Germany', genre: 'Rock' }
    ],
    rap: [
      { name: 'Hip Hop Radio', url: 'https://stream.laut.fm/hiphop', country: 'Germany', genre: 'Hip Hop' },
      { name: 'Rap Station', url: 'https://stream.laut.fm/rapstation', country: 'Germany', genre: 'Rap' },
      { name: 'Urban Radio', url: 'https://stream.laut.fm/urbanradio', country: 'Germany', genre: 'Hip Hop' }
    ],
    rnb: [
      { name: 'R&B Radio', url: 'https://stream.laut.fm/rnb', country: 'USA', genre: 'R&B' },
      { name: 'Soul FM', url: 'https://stream.laut.fm/soulfm', country: 'USA', genre: 'R&B/Soul' },
      { name: 'Smooth R&B', url: 'https://stream.laut.fm/smoothrnb', country: 'USA', genre: 'R&B' }
    ],
    gospel: [
      { name: 'Gospel Radio', url: 'https://stream.laut.fm/gospel', country: 'USA', genre: 'Gospel' },
      { name: 'Praise FM', url: 'https://stream.laut.fm/praisefm', country: 'USA', genre: 'Gospel' },
      { name: 'Christian Radio', url: 'https://stream.laut.fm/christianradio', country: 'USA', genre: 'Gospel' }
    ],
    israeli: [
      { name: 'Galei Israel', url: 'https://glzwizzlv.bynetcdn.com/streamglz_CarZlaSc/', country: 'Israel', genre: 'Israeli' },
      { name: 'Radio Kol Chai', url: 'https://live.streamgates.net/KolChaiMedia/k99live', country: 'Israel', genre: 'Israeli' },
      { name: 'Radio Darom', url: 'https://live.streamgates.net/Darom/Daromlive', country: 'Israel', genre: 'Israeli' }
    ],
    arabic: [
      { name: 'Arabic Radio', url: 'https://stream.laut.fm/arabicmusic', country: 'Middle East', genre: 'Arabic' },
      { name: 'MBC FM', url: 'https://stream.laut.fm/mbcfm', country: 'Middle East', genre: 'Arabic' },
      { name: 'Rotana FM', url: 'https://stream.laut.fm/rotana', country: 'Middle East', genre: 'Arabic' }
    ],
    metal: [
      { name: 'Metal Radio', url: 'https://streams.radiobob.de/bob-metal/mp3-192', country: 'Germany', genre: 'Heavy Metal' },
      { name: 'Rock Hard FM', url: 'https://stream.laut.fm/rockhard', country: 'Germany', genre: 'Metal' },
      { name: 'Metal Zone', url: 'https://stream.laut.fm/metalzone', country: 'Germany', genre: 'Heavy Metal' }
    ]
  };

  useEffect(() => {
    const audio = audioRef.current;
    audio.volume = volume;

    audio.addEventListener('play', () => setIsPlaying(true));
    audio.addEventListener('pause', () => setIsPlaying(false));
    audio.addEventListener('ended', handleNext);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('play', () => setIsPlaying(true));
      audio.removeEventListener('pause', () => setIsPlaying(false));
      audio.removeEventListener('ended', handleNext);
      audio.removeEventListener('error', handleError);
    };
  }, []);

  useEffect(() => {
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const handleError = (e) => {
    console.error('Audio error:', e);
    setIsPlaying(false);
    setLoading(false);
    toast.error('Failed to play station. Trying next...');
    handleNext();
  };

  const playStation = (station) => {
    setLoading(true);
    const audio = audioRef.current;
    
    audio.pause();
    audio.src = station.url;
    audio.load();
    
    audio.play()
      .then(() => {
        setCurrentStation(station);
        setLoading(false);
        toast.success(`Now playing: ${station.name}`);
      })
      .catch((error) => {
        console.error('Play error:', error);
        setLoading(false);
        toast.error('Failed to play station');
      });
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    
    if (isPlaying) {
      audio.pause();
    } else {
      if (currentStation) {
        audio.play().catch(() => toast.error('Failed to play'));
      } else {
        // Play first station in current genre
        const firstStation = stationsByGenre[activeGenre][0];
        playStation(firstStation);
      }
    }
  };

  const handleNext = () => {
    if (!currentStation) return;
    
    const currentGenreStations = stationsByGenre[activeGenre];
    const currentIndex = currentGenreStations.findIndex(s => s.url === currentStation.url);
    const nextIndex = (currentIndex + 1) % currentGenreStations.length;
    
    playStation(currentGenreStations[nextIndex]);
  };

  const handleVolumeChange = (value) => {
    setVolume(value[0]);
    if (value[0] > 0) setIsMuted(false);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const toggleFavorite = (station) => {
    const isFav = favorites.some(fav => fav.url === station.url);
    
    if (isFav) {
      setFavorites(favorites.filter(fav => fav.url !== station.url));
      toast.info('Removed from favorites');
    } else {
      setFavorites([...favorites, station]);
      toast.success('Added to favorites');
    }
  };

  const isFavorite = (station) => {
    return favorites.some(fav => fav.url === station.url);
  };

  const searchStations = async () => {
    if (!searchQuery.trim()) return;
    
    setLoading(true);
    try {
      const response = await fetch(`https://de1.api.radio-browser.info/json/stations/byname/${encodeURIComponent(searchQuery)}?limit=20`);
      const data = await response.json();
      
      const formattedStations = data.map(station => ({
        name: station.name,
        url: station.url_resolved || station.url,
        country: station.country,
        genre: station.tags || station.genre || 'Various'
      }));
      
      setSearchResults(formattedStations);
      toast.success(`Found ${formattedStations.length} stations`);
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Search failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="tribe-music-container">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 bg-gradient-to-br from-pink-500/20 to-purple-500/20 rounded-2xl flex items-center justify-center">
          <Music className="w-8 h-8 text-pink-400" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">Tribe AI</span>{' '}
            <span className="text-slate-200">Music</span>
          </h2>
          <p className="text-slate-400 text-sm">Free radio stations from around the world</p>
        </div>
      </div>

      {/* Now Playing Card */}
      <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border-slate-700/50 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className={`w-20 h-20 rounded-full bg-gradient-to-br from-pink-500/30 to-purple-500/30 flex items-center justify-center ${isPlaying ? 'animate-pulse' : ''}`}>
              <Radio className={`w-10 h-10 text-pink-400 ${isPlaying ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <p className="text-sm text-slate-400 mb-1">Now Playing</p>
              {currentStation ? (
                <>
                  <h3 className="text-xl font-bold text-slate-100">{currentStation.name}</h3>
                  <p className="text-sm text-slate-400">{currentStation.country} • {currentStation.genre}</p>
                </>
              ) : (
                <p className="text-slate-400">No station selected</p>
              )}
            </div>
          </div>
        </div>

        {/* Player Controls */}
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-4">
            <Button
              onClick={togglePlay}
              disabled={loading}
              className="w-16 h-16 rounded-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-slate-950 border-0"
              data-testid="play-pause-btn"
            >
              {loading ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-8 h-8" />
              ) : (
                <Play className="w-8 h-8 ml-1" />
              )}
            </Button>
            <Button
              onClick={handleNext}
              disabled={!currentStation}
              variant="outline"
              className="border-pink-500/30 hover:border-pink-500 text-pink-400"
              data-testid="next-btn"
            >
              <SkipForward className="w-5 h-5" />
            </Button>
          </div>

          {/* Volume Control */}
          <div className="flex items-center gap-3">
            <Button
              onClick={toggleMute}
              variant="ghost"
              size="sm"
              className="text-slate-400"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </Button>
            <Slider
              value={[isMuted ? 0 : volume]}
              onValueChange={handleVolumeChange}
              min={0}
              max={1}
              step={0.01}
              className="flex-1"
            />
            <span className="text-xs text-slate-400 w-12">{Math.round((isMuted ? 0 : volume) * 100)}%</span>
          </div>
        </div>
      </Card>

      {/* Stations Tabs */}
      <Tabs value={activeGenre} onValueChange={setActiveGenre} className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 flex-wrap h-auto">
          <TabsTrigger value="pop" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Pop
          </TabsTrigger>
          <TabsTrigger value="rock" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Rock
          </TabsTrigger>
          <TabsTrigger value="rap" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Rap/Hip Hop
          </TabsTrigger>
          <TabsTrigger value="rnb" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            R&B/Soul
          </TabsTrigger>
          <TabsTrigger value="gospel" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Gospel
          </TabsTrigger>
          <TabsTrigger value="israeli" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Israeli
          </TabsTrigger>
          <TabsTrigger value="arabic" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Arabic
          </TabsTrigger>
          <TabsTrigger value="metal" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Metal
          </TabsTrigger>
          <TabsTrigger value="search" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            <Search className="w-4 h-4 mr-1" /> Search
          </TabsTrigger>
          <TabsTrigger value="favorites" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            <Heart className="w-4 h-4 mr-1" /> Favorites
          </TabsTrigger>
        </TabsList>

        {/* Genre Tabs Content */}
        {Object.entries(stationsByGenre).map(([genre, stations]) => (
          <TabsContent key={genre} value={genre} className="space-y-3">
            {stations.map((station, idx) => (
              <Card 
                key={idx} 
                className={`bg-slate-900/50 border-slate-700/50 p-4 hover:border-pink-500/50 transition-all cursor-pointer ${
                  currentStation?.url === station.url ? 'border-pink-500 bg-pink-950/20' : ''
                }`}
                onClick={() => playStation(station)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Radio className="w-5 h-5 text-pink-400" />
                    <div>
                      <h4 className="font-semibold text-slate-100">{station.name}</h4>
                      <p className="text-xs text-slate-400">{station.country} • {station.genre}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {currentStation?.url === station.url && isPlaying && (
                      <div className="flex gap-1 items-end h-4">
                        <div className="w-1 bg-pink-400 animate-pulse" style={{height: '40%'}}></div>
                        <div className="w-1 bg-pink-400 animate-pulse" style={{height: '100%', animationDelay: '0.2s'}}></div>
                        <div className="w-1 bg-pink-400 animate-pulse" style={{height: '60%', animationDelay: '0.4s'}}></div>
                      </div>
                    )}
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(station);
                      }}
                      variant="ghost"
                      size="sm"
                      className={isFavorite(station) ? 'text-pink-400' : 'text-slate-400'}
                    >
                      <Heart className={`w-4 h-4 ${isFavorite(station) ? 'fill-current' : ''}`} />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </TabsContent>
        ))}

        {/* Search Tab */}
        <TabsContent value="search" className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Search for radio stations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchStations()}
              className="bg-slate-800 border-slate-600 text-slate-100"
            />
            <Button
              onClick={searchStations}
              disabled={loading || !searchQuery.trim()}
              className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-slate-950 border-0"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            </Button>
          </div>

          <div className="space-y-3">
            {searchResults.map((station, idx) => (
              <Card 
                key={idx} 
                className="bg-slate-900/50 border-slate-700/50 p-4 hover:border-pink-500/50 transition-all cursor-pointer"
                onClick={() => playStation(station)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Radio className="w-5 h-5 text-pink-400" />
                    <div>
                      <h4 className="font-semibold text-slate-100">{station.name}</h4>
                      <p className="text-xs text-slate-400">{station.country} • {station.genre}</p>
                    </div>
                  </div>
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(station);
                    }}
                    variant="ghost"
                    size="sm"
                    className={isFavorite(station) ? 'text-pink-400' : 'text-slate-400'}
                  >
                    <Heart className={`w-4 h-4 ${isFavorite(station) ? 'fill-current' : ''}`} />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Favorites Tab */}
        <TabsContent value="favorites" className="space-y-3">
          {favorites.length === 0 ? (
            <Card className="bg-slate-900/50 border-slate-700/50 p-12 text-center">
              <Heart className="w-16 h-16 mx-auto mb-4 text-slate-600" />
              <p className="text-slate-400">No favorite stations yet</p>
              <p className="text-sm text-slate-500 mt-2">Click the heart icon to save your favorite stations</p>
            </Card>
          ) : (
            favorites.map((station, idx) => (
              <Card 
                key={idx} 
                className={`bg-slate-900/50 border-slate-700/50 p-4 hover:border-pink-500/50 transition-all cursor-pointer ${
                  currentStation?.url === station.url ? 'border-pink-500 bg-pink-950/20' : ''
                }`}
                onClick={() => playStation(station)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Radio className="w-5 h-5 text-pink-400" />
                    <div>
                      <h4 className="font-semibold text-slate-100">{station.name}</h4>
                      <p className="text-xs text-slate-400">{station.country} • {station.genre}</p>
                    </div>
                  </div>
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(station);
                    }}
                    variant="ghost"
                    size="sm"
                    className="text-pink-400"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </Button>
                </div>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Info Card */}
      <Card className="bg-gradient-to-br from-pink-500/10 to-purple-500/10 border-pink-500/20 p-4">
        <p className="text-sm text-slate-300">
          <strong className="text-pink-400">🎵 Enjoy free music!</strong> Listen to radio stations from around the world while you work. 
          All streams are legal and free. Use the heart icon to save your favorites!
        </p>
      </Card>
    </div>
  );
};

export default TribeAIMusic;