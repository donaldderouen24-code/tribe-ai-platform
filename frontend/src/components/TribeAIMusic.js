import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { Music, Play, Pause, Volume2, VolumeX, Radio, Search, Heart, SkipForward, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Slider } from './ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

const TribeAIMusic = ({ audioEnabled = true }) => {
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

  // Curated stations by genre - Updated with verified working streams
  const stationsByGenre = {
    pop: [
      { name: 'BBC Radio 1', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_radio_one', country: 'UK', genre: 'Pop' },
      { name: 'BBC Radio 2', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_radio_two', country: 'UK', genre: 'Pop' },
      { name: 'SomaFM - Indie Pop Rocks', url: 'http://ice1.somafm.com/indiepop-128-mp3', country: 'USA', genre: 'Indie Pop' },
      { name: 'SomaFM - PopTron', url: 'http://ice1.somafm.com/poptron-128-mp3', country: 'USA', genre: 'Indie Pop' }
    ],
    rock: [
      { name: 'SomaFM - Left Coast 70s', url: 'http://ice1.somafm.com/seventies-128-mp3', country: 'USA', genre: 'Classic Rock' },
      { name: 'Radio Paradise - Main', url: 'http://stream.radioparadise.com/mp3-128', country: 'USA', genre: 'Rock' },
      { name: 'KEXP Seattle', url: 'http://live-mp3-128.kexp.org/kexp128.mp3', country: 'USA', genre: 'Alternative Rock' },
      { name: 'SomaFM - Covers', url: 'http://ice1.somafm.com/covers-128-mp3', country: 'USA', genre: 'Cover Songs' }
    ],
    rap: [
      { name: 'SomaFM - Underground 80s', url: 'http://ice1.somafm.com/u80s-128-mp3', country: 'USA', genre: 'Hip Hop/80s' },
      { name: 'SomaFM - Mission Control', url: 'http://ice1.somafm.com/missioncontrol-128-mp3', country: 'USA', genre: 'Hip Hop/Electronic' },
      { name: 'Dublab', url: 'http://dublab.out.airtime.pro/dublab_a', country: 'USA', genre: 'Hip Hop/Electronic' }
    ],
    rnb: [
      { name: 'SomaFM - Seven Inch Soul', url: 'http://ice1.somafm.com/7soul-128-mp3', country: 'USA', genre: 'Soul/R&B' },
      { name: 'SomaFM - Illinois Street Lounge', url: 'http://ice1.somafm.com/illstreet-128-mp3', country: 'USA', genre: 'Downtempo R&B' },
      { name: 'SomaFM - Groove Salad', url: 'http://ice1.somafm.com/groovesalad-128-mp3', country: 'USA', genre: 'Chill/R&B' }
    ],
    gospel: [
      { name: 'BBC Radio World Service', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_world_service', country: 'UK', genre: 'Talk/Music' },
      { name: 'BBC Radio 4', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_radio_fourfm', country: 'UK', genre: 'Talk/Music' },
      { name: 'Radio Paradise - Mellow', url: 'http://stream.radioparadise.com/mellow-128', country: 'USA', genre: 'Mellow Mix' }
    ],
    israeli: [
      { name: 'Galei Zahal', url: 'http://glzwizzlv.bynetcdn.com/glglz_mp3', country: 'Israel', genre: 'Israeli' },
      { name: 'SomaFM - Drone Zone', url: 'http://ice1.somafm.com/dronezone-128-mp3', country: 'USA', genre: 'Ambient' },
      { name: 'SomaFM - Space Station', url: 'http://ice1.somafm.com/spacestation-128-mp3', country: 'USA', genre: 'Ambient' }
    ],
    arabic: [
      { name: 'BBC Arabic', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_arabic_radio', country: 'UK/Middle East', genre: 'Arabic' },
      { name: 'Monte Carlo Doualiya', url: 'http://montecarlodoualiya128k.ice.infomaniak.ch/mc-doualiya.mp3', country: 'France/Arabic', genre: 'Arabic' },
      { name: 'SomaFM - Groove Salad', url: 'http://ice1.somafm.com/groovesalad-128-mp3', country: 'USA', genre: 'World/Chill' }
    ],
    metal: [
      { name: 'SomaFM - Metal Detector', url: 'http://ice1.somafm.com/metal-128-mp3', country: 'USA', genre: 'Heavy Metal' },
      { name: 'SomaFM - Sonic Universe', url: 'http://ice1.somafm.com/sonicuniverse-128-mp3', country: 'USA', genre: 'Progressive Rock' },
      { name: 'Radio Bob Metal', url: 'http://streams.radiobob.de/bob-metal/mp3-192', country: 'Germany', genre: 'Metal' }
    ],
    news: [
      { name: 'BBC World Service', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_world_service', country: 'UK', genre: 'News' },
      { name: 'BBC Radio 4', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_radio_fourfm', country: 'UK', genre: 'News/Talk' },
      { name: 'NPR News (WYPR)', url: 'http://wtmd-ice.streamguys1.com/wypr-1-mp3', country: 'USA', genre: 'News/NPR' },
      { name: 'BBC Radio 5 Live', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_radio_five_live', country: 'UK', genre: 'News/Sports' }
    ],
    classical: [
      { name: 'Vermont Public Classical', url: 'http://vprclassical.streamguys1.com/vprclassical128.mp3', country: 'USA', genre: 'Classical' },
      { name: 'WRTI Classical', url: 'http://wrti-live.streamguys1.com/classical-mp3', country: 'USA', genre: 'Classical' },
      { name: 'BBC Radio 3', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_radio_three', country: 'UK', genre: 'Classical' },
      { name: 'SomaFM - Drone Zone', url: 'http://ice1.somafm.com/dronezone-128-mp3', country: 'USA', genre: 'Ambient/Classical' }
    ],
    jazz: [
      { name: 'WRTI Jazz', url: 'http://wrti-live.streamguys1.com/jazz-mp3', country: 'USA', genre: 'Jazz' },
      { name: 'Vermont Public Jazz', url: 'http://vprjazz.streamguys1.com/vprjazz128.mp3', country: 'USA', genre: 'Jazz' },
      { name: 'SomaFM - Sonic Universe', url: 'http://ice1.somafm.com/sonicuniverse-128-mp3', country: 'USA', genre: 'Eclectic Jazz' },
      { name: 'Radio Paradise - Eclectic', url: 'http://stream.radioparadise.com/eclectic-128', country: 'USA', genre: 'Eclectic/Jazz' }
    ],
    blues: [
      { name: 'SomaFM - Boot Liquor', url: 'http://ice1.somafm.com/bootliquor-128-mp3', country: 'USA', genre: 'Americana/Blues' },
      { name: 'SomaFM - Deep Space One', url: 'http://ice1.somafm.com/deepspaceone-128-mp3', country: 'USA', genre: 'Deep Blues/Ambient' },
      { name: 'Radio Paradise - Rock Mix', url: 'http://stream.radioparadise.com/rock-128', country: 'USA', genre: 'Blues Rock' },
      { name: 'BBC Radio 6 Music', url: 'http://stream.live.vc.bbcmedia.co.uk/bbc_6music', country: 'UK', genre: 'Alternative/Blues' }
    ],
    country: [
      { name: 'SomaFM - Boot Liquor', url: 'http://ice1.somafm.com/bootliquor-128-mp3', country: 'USA', genre: 'Country/Folk' },
      { name: 'Radio Paradise - Main', url: 'http://stream.radioparadise.com/mp3-128', country: 'USA', genre: 'Eclectic/Country' },
      { name: 'SomaFM - Folk Forward', url: 'http://ice1.somafm.com/folkfwd-128-mp3', country: 'USA', genre: 'Folk/Country' },
      { name: 'SomaFM - Suburbs of Goa', url: 'http://ice1.somafm.com/suburbsofgoa-128-mp3', country: 'USA', genre: 'World/Folk' }
    ],
    oldies: [
      { name: 'SomaFM - Left Coast 70s', url: 'http://ice1.somafm.com/seventies-128-mp3', country: 'USA', genre: '1970s Classics' },
      { name: 'SomaFM - Underground 80s', url: 'http://ice1.somafm.com/u80s-128-mp3', country: 'USA', genre: '1980s Classics' },
      { name: 'SomaFM - Covers', url: 'http://ice1.somafm.com/covers-128-mp3', country: 'USA', genre: 'Classic Cover Songs' },
      { name: 'Radio Paradise - Rock', url: 'http://stream.radioparadise.com/rock-128', country: 'USA', genre: 'Classic Rock' }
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

  // Handle audio enabled/disabled in split screen
  useEffect(() => {
    const audio = audioRef.current;
    if (!audioEnabled && isPlaying) {
      // Mute audio when this panel is not active
      audio.volume = 0;
    } else if (audioEnabled) {
      // Restore volume when this panel becomes active
      audio.volume = isMuted ? 0 : volume;
    }
  }, [audioEnabled, isMuted, volume, isPlaying]);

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
      {/* Audio Status Indicator (Split Screen Mode) */}
      {!audioEnabled && (
        <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3 flex items-center gap-3">
          <VolumeX className="w-5 h-5 text-yellow-400" />
          <div>
            <p className="text-sm text-yellow-300 font-medium">Audio Muted (Split Screen)</p>
            <p className="text-xs text-yellow-400/70">Switch to this panel to hear audio</p>
          </div>
        </div>
      )}
      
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
          <p className="text-slate-400 text-sm">Free music, news & radio from around the world</p>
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
          <TabsTrigger value="news" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            World News
          </TabsTrigger>
          <TabsTrigger value="classical" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Classical
          </TabsTrigger>
          <TabsTrigger value="jazz" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Jazz
          </TabsTrigger>
          <TabsTrigger value="blues" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Blues
          </TabsTrigger>
          <TabsTrigger value="country" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Country
          </TabsTrigger>
          <TabsTrigger value="oldies" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950">
            Oldies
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
          <strong className="text-pink-400">🎵 Enjoy free music & news!</strong> Listen to radio stations from around the world while you work. 
          Stream Pop, Rock, Hip Hop, R&B, Gospel, World News, Classical, Jazz, Blues, Country, Oldies, and more! All streams are legal and free. Use the heart icon to save your favorites!
        </p>
      </Card>
    </div>
  );
};

export default TribeAIMusic;