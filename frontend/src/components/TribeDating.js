import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Heart, MessageCircle, Users, Calendar, X, Send, MapPin, Filter, Star, Shield, Flag } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TribeDating = () => {
  const [activeSection, setActiveSection] = useState('dating_for_all');
  const [hasProfile, setHasProfile] = useState(false);
  const [myProfile, setMyProfile] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [matches, setMatches] = useState([]);
  const [groups, setGroups] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveUsers, setLiveUsers] = useState([]);
  const [suggestions, setSuggestions] = useState([]);

  // Religious sections with curated couple images
  const sections = [
    { 
      id: 'plenty_of_jews', 
      name: 'Plenty of Jews', 
      icon: '✡️', 
      color: 'blue',
      bannerImage: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&h=400&fit=crop',
      coupleImages: [
        'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1522529599102-193c0d76b5b6?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1581403341630-a6e0b9d2d257?w=400&h=400&fit=crop'
      ]
    },
    { 
      id: 'christians_of_light', 
      name: 'Christians of the Light', 
      icon: '✝️', 
      color: 'purple',
      bannerImage: 'https://images.unsplash.com/photo-1516589091380-5d8e87df6999?w=1200&h=400&fit=crop',
      coupleImages: [
        'https://images.unsplash.com/photo-1524638431109-93d95c968f03?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1606216794079-e36d480c66a6?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1515488764276-beab7607c1e6?w=400&h=400&fit=crop'
      ]
    },
    { 
      id: 'islam', 
      name: 'Islam', 
      icon: '☪️', 
      color: 'green',
      bannerImage: 'https://images.unsplash.com/photo-1583952734752-80b8d2895ab7?w=1200&h=400&fit=crop',
      coupleImages: [
        'https://images.unsplash.com/photo-1591604466107-ec97de577aff?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1616529735477-691456b9649a?w=400&h=400&fit=crop'
      ]
    },
    { 
      id: 'dating_for_all', 
      name: 'Dating for All', 
      icon: '🌍', 
      color: 'pink',
      bannerImage: 'https://images.unsplash.com/photo-1522543558187-768b6df7c25c?w=1200&h=400&fit=crop',
      coupleImages: [
        'https://images.unsplash.com/photo-1521747116042-5a810fda9664?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=400&h=400&fit=crop',
        'https://images.unsplash.com/photo-1484863137850-59afcfe05386?w=400&h=400&fit=crop'
      ]
    }
  ];

  // Get random couple image for section
  const getRandomCoupleImage = (sectionId) => {
    const section = sections.find(s => s.id === sectionId);
    if (section && section.coupleImages.length > 0) {
      return section.coupleImages[Math.floor(Math.random() * section.coupleImages.length)];
    }
    return 'https://images.unsplash.com/photo-1522543558187-768b6df7c25c?w=400&h=400&fit=crop';
  };

  // Profile creation form state
  const [profileForm, setProfileForm] = useState({
    display_name: '',
    age: '',
    gender: '',
    looking_for: [],
    religious_section: 'dating_for_all',
    city: '',
    state: '',
    country: '',
    bio: '',
    interests: [],
    height: '',
    education: '',
    occupation: ''
  });

  useEffect(() => {
    checkProfile();
  }, []);

  const checkProfile = async () => {
    try {
      const response = await axios.get(`${API}/dating/profile/me`, {
        withCredentials: true
      });
      if (response.data.profile) {
        setMyProfile(response.data.profile);
        setHasProfile(true);
        setActiveSection(response.data.profile.religious_section);
        loadProfiles(response.data.profile.religious_section);
        loadMatches();
      }
    } catch (error) {
      console.error('Check profile error:', error);
      // Not an error if user doesn't have profile yet
      if (error.response?.status !== 404 && error.response?.status !== 401) {
        console.error('Unexpected error checking profile:', error);
      }
    }
  };

  const createProfile = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!profileForm.display_name.trim()) {
      toast.error('Please enter your display name');
      return;
    }
    if (!profileForm.age || profileForm.age < 18) {
      toast.error('You must be 18 or older to join');
      return;
    }
    if (!profileForm.gender) {
      toast.error('Please select your gender');
      return;
    }
    if (profileForm.looking_for.length === 0) {
      toast.error('Please select who you are looking for');
      return;
    }
    if (!profileForm.city.trim()) {
      toast.error('Please enter your city');
      return;
    }
    if (!profileForm.country.trim()) {
      toast.error('Please enter your country');
      return;
    }
    if (!profileForm.bio.trim() || profileForm.bio.trim().length < 20) {
      toast.error('Please write a bio (at least 20 characters)');
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.post(`${API}/dating/profile`, {
        ...profileForm,
        age: parseInt(profileForm.age)
      }, {
        withCredentials: true
      });
      
      // Store guest email in localStorage if provided
      if (response.data.user_email) {
        localStorage.setItem('tribe_dating_email', response.data.user_email);
      }
      
      toast.success('🎉 Profile created! Welcome to Tribe Dating!');
      
      // Set profile immediately to avoid extra API call
      if (response.data.profile) {
        setMyProfile(response.data.profile);
        setHasProfile(true);
        setActiveSection(response.data.profile.religious_section);
        await loadProfiles(response.data.profile.religious_section);
      }
    } catch (error) {
      console.error('Create profile error:', error);
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to create profile';
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const loadProfiles = async (section = activeSection) => {
    try {
      const response = await axios.post(`${API}/dating/search`, {
        religious_section: section,
        limit: 20
      }, {
        withCredentials: true
      });
      const profilesList = response.data.profiles || [];
      setProfiles(profilesList);
      
      // Simulate "Who's Live" - mark random profiles as online
      const liveCount = Math.min(5, Math.floor(profilesList.length * 0.3));
      const shuffled = [...profilesList].sort(() => 0.5 - Math.random());
      setLiveUsers(shuffled.slice(0, liveCount));
      
      // Simulate "Match Suggestions" - pick profiles with high compatibility
      const suggestionsCount = Math.min(6, profilesList.length);
      setSuggestions(shuffled.slice(0, suggestionsCount));
    } catch (error) {
      console.error('Load profiles error:', error);
    }
  };

  const loadMatches = async () => {
    try {
      const response = await axios.get(`${API}/dating/matches`, {
        withCredentials: true
      });
      setMatches(response.data.matches || []);
    } catch (error) {
      console.error('Load matches error:', error);
    }
  };

  const loadGroups = async () => {
    try {
      const response = await axios.get(`${API}/dating/groups`, {
        params: { religious_section: activeSection }
      });
      setGroups(response.data.groups || []);
    } catch (error) {
      console.error('Load groups error:', error);
    }
  };

  const loadEvents = async () => {
    try {
      const response = await axios.get(`${API}/dating/events`, {
        params: { religious_section: activeSection }
      });
      setEvents(response.data.events || []);
    } catch (error) {
      console.error('Load events error:', error);
    }
  };

  const likeProfile = async (userId) => {
    try {
      const response = await axios.post(`${API}/dating/like/${userId}`, {}, {
        withCredentials: true
      });
      if (response.data.matched) {
        toast.success('🎉 It\'s a match!');
        loadMatches();
      } else {
        toast.success('Profile liked!');
      }
      loadProfiles();
    } catch (error) {
      toast.error('Failed to like profile');
    }
  };

  const loadConversation = async (userId) => {
    try {
      const response = await axios.get(`${API}/dating/messages/${userId}`, {
        withCredentials: true
      });
      setMessages(response.data.messages || []);
    } catch (error) {
      console.error('Load conversation error:', error);
    }
  };

  const sendMessage = async () => {
    if (!messageText.trim() || !selectedMatch) return;
    
    try {
      await axios.post(`${API}/dating/messages/send`, {
        receiver_id: selectedMatch.profile.user_id,
        message: messageText
      }, {
        withCredentials: true
      });
      setMessageText('');
      loadConversation(selectedMatch.profile.user_id);
    } catch (error) {
      toast.error('Failed to send message');
    }
  };

  // Profile Creation Form
  if (!hasProfile) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 bg-gradient-to-br from-pink-500/20 to-red-500/20 rounded-2xl flex items-center justify-center">
            <Heart className="w-8 h-8 text-pink-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="bg-gradient-to-r from-pink-400 to-red-400 bg-clip-text text-transparent">Tribe</span>{' '}
              <span className="text-slate-200">Dating</span>
            </h2>
            <p className="text-slate-400 text-sm">Find your perfect match in your community</p>
          </div>
        </div>

        {/* Profile Creation */}
        <Card className="bg-slate-900/50 border-slate-700/50 p-6">
          <h3 className="text-2xl font-bold text-slate-100 mb-6">Create Your Dating Profile</h3>
          
          <form onSubmit={createProfile} className="space-y-6">
            {/* Religious Section */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Choose Your Community</label>
              <div className="grid grid-cols-2 gap-3">
                {sections.map(section => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setProfileForm({...profileForm, religious_section: section.id})}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      profileForm.religious_section === section.id
                        ? `border-${section.color}-500 bg-${section.color}-500/20`
                        : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-2xl mb-2">{section.icon}</div>
                    <div className="text-sm font-semibold text-slate-200">{section.name}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Display Name</label>
                <Input
                  required
                  value={profileForm.display_name}
                  onChange={(e) => setProfileForm({...profileForm, display_name: e.target.value})}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Age</label>
                <Input
                  required
                  type="number"
                  min="18"
                  max="99"
                  value={profileForm.age}
                  onChange={(e) => setProfileForm({...profileForm, age: e.target.value})}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                />
              </div>
            </div>

            {/* Gender */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">I am a</label>
                <Select value={profileForm.gender} onValueChange={(val) => setProfileForm({...profileForm, gender: val})}>
                  <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="male">Man</SelectItem>
                    <SelectItem value="female">Woman</SelectItem>
                    <SelectItem value="non-binary">Non-binary</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Looking for</label>
                <Select 
                  value={profileForm.looking_for[0] || ''} 
                  onValueChange={(val) => setProfileForm({...profileForm, looking_for: [val]})}
                >
                  <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue placeholder="Select preference" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="male">Men</SelectItem>
                    <SelectItem value="female">Women</SelectItem>
                    <SelectItem value="all">Everyone</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Location */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">City</label>
                <Input
                  required
                  value={profileForm.city}
                  onChange={(e) => setProfileForm({...profileForm, city: e.target.value})}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  placeholder="New York"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">State/Province</label>
                <Input
                  value={profileForm.state}
                  onChange={(e) => setProfileForm({...profileForm, state: e.target.value})}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  placeholder="NY"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Country</label>
                <Input
                  required
                  value={profileForm.country}
                  onChange={(e) => setProfileForm({...profileForm, country: e.target.value})}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  placeholder="USA"
                />
              </div>
            </div>

            {/* Bio */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">About Me</label>
              <Textarea
                required
                value={profileForm.bio}
                onChange={(e) => setProfileForm({...profileForm, bio: e.target.value})}
                className="bg-slate-800 border-slate-600 text-slate-100"
                rows={4}
                placeholder="Tell us about yourself, your interests, what you're looking for..."
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white text-lg py-6"
            >
              {loading ? 'Creating Profile...' : 'Join Tribe Dating'}
            </Button>
          </form>
        </Card>

        {/* Safety Notice */}
        <Card className="bg-blue-500/10 border-blue-500/20 p-4">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-slate-300">
                <strong className="text-blue-400">Safety First:</strong> Always meet in public places. Never share personal information like address or financial details. Report any suspicious behavior.
              </p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Get current section data
  const currentSection = sections.find(s => s.id === activeSection) || sections[3];

  // Main Dating Interface (POF Style)
  return (
    <div className="space-y-6">
      {/* Banner with Section Image */}
      <div 
        className="relative h-48 rounded-2xl overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.7)), url(${currentSection.bannerImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="text-6xl mb-3">{currentSection.icon}</div>
            <h2 className="text-4xl font-bold text-white mb-2" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              {currentSection.name}
            </h2>
            <p className="text-white/80">Welcome, {myProfile?.display_name}! Find your perfect match</p>
          </div>
        </div>
      </div>

      {/* Section Selector - POF Style */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {sections.map(section => (
          <button
            key={section.id}
            onClick={() => {
              setActiveSection(section.id);
              loadProfiles(section.id);
            }}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl border-2 transition-all whitespace-nowrap ${
              activeSection === section.id
                ? 'border-pink-500 bg-gradient-to-r from-pink-500 to-red-500 text-white shadow-lg'
                : 'border-slate-700 bg-slate-800/50 text-slate-400 hover:border-pink-500/50'
            }`}
          >
            <span className="text-2xl">{section.icon}</span>
            <span className="text-sm font-semibold">{section.name}</span>
          </button>
        ))}
      </div>

      {/* Who's Live Now - POF Style */}
      {liveUsers.length > 0 && (
        <Card className="bg-slate-900/50 border-slate-700/50 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              Who's Live Now
            </h3>
            <span className="text-sm text-slate-400">{liveUsers.length} online</span>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {liveUsers.map(user => (
              <div key={user.user_id} className="flex-shrink-0 cursor-pointer" onClick={() => setSelectedProfile(user)}>
                <div className="relative">
                  <div 
                    className="w-24 h-24 rounded-xl bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center overflow-hidden"
                    style={{
                      backgroundImage: `url(${getRandomCoupleImage(activeSection)})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                  >
                    {!user.photos || user.photos.length === 0 && (
                      <span className="text-3xl text-white">{user.display_name?.charAt(0)}</span>
                    )}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-2 border-slate-900 rounded-full"></div>
                </div>
                <p className="text-xs text-slate-300 mt-2 text-center font-medium">{user.display_name}</p>
                <p className="text-xs text-slate-500 text-center">{user.age}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Match Suggestions - POF Style */}
      {suggestions.length > 0 && (
        <Card className="bg-slate-900/50 border-slate-700/50 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Star className="w-5 h-5 text-yellow-400" />
              Suggested For You
            </h3>
            <span className="text-sm text-pink-400 cursor-pointer hover:underline">See All</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {suggestions.map(user => (
              <Card 
                key={user.user_id} 
                className="bg-slate-800/50 border-slate-700/50 overflow-hidden hover:border-pink-500/50 transition-all cursor-pointer"
                onClick={() => setSelectedProfile(user)}
              >
                <div 
                  className="h-40 bg-gradient-to-br from-pink-500/20 to-purple-500/20 flex items-center justify-center"
                  style={{
                    backgroundImage: `url(${getRandomCoupleImage(activeSection)})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }}
                >
                  {!user.photos || user.photos.length === 0 && (
                    <Avatar className="w-20 h-20 border-4 border-white/20">
                      <AvatarFallback className="bg-gradient-to-br from-pink-500 to-red-500 text-white text-2xl">
                        {user.display_name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
                <div className="p-3">
                  <h4 className="font-bold text-slate-100 text-sm">{user.display_name}, {user.age}</h4>
                  <p className="text-xs text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {user.city}
                  </p>
                  <p className="text-xs text-slate-300 mt-2 line-clamp-2">{user.bio}</p>
                  <Button 
                    onClick={(e) => {
                      e.stopPropagation();
                      likeProfile(user.user_id);
                    }}
                    className="w-full mt-3 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white text-xs"
                  >
                    <Heart className="w-3 h-3 mr-1" />
                    Like
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </Card>
      )}

      {/* Main Tabs */}
      <Tabs defaultValue="discover" className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
          <TabsTrigger 
            value="discover"
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-red-500 data-[state=active]:text-white"
          >
            <Heart className="w-4 h-4 mr-2" />
            Discover
          </TabsTrigger>
          <TabsTrigger 
            value="matches"
            onClick={loadMatches}
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-red-500 data-[state=active]:text-white"
          >
            <MessageCircle className="w-4 h-4 mr-2" />
            Matches ({matches.length})
          </TabsTrigger>
          <TabsTrigger 
            value="groups"
            onClick={loadGroups}
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-red-500 data-[state=active]:text-white"
          >
            <Users className="w-4 h-4 mr-2" />
            Groups
          </TabsTrigger>
          <TabsTrigger 
            value="events"
            onClick={loadEvents}
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-red-500 data-[state=active]:text-white"
          >
            <Calendar className="w-4 h-4 mr-2" />
            Events
          </TabsTrigger>
        </TabsList>

        {/* Discover Tab - Browse Profiles */}
        <TabsContent value="discover" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profiles.map(profile => (
              <Card key={profile.user_id} className="bg-slate-900/50 border-slate-700/50 overflow-hidden hover:border-pink-500/30 transition-all">
                <div 
                  className="h-48 flex items-center justify-center relative"
                  style={{
                    backgroundImage: `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.5)), url(${getRandomCoupleImage(profile.religious_section)})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  }}
                >
                  <Avatar className="w-32 h-32 border-4 border-white/20">
                    <AvatarFallback className="bg-gradient-to-br from-pink-500 to-red-500 text-white text-4xl">
                      {profile.display_name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  {/* Online indicator (random) */}
                  {Math.random() > 0.7 && (
                    <div className="absolute top-3 right-3 flex items-center gap-1 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                      <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                      Online
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-3">
                  <div>
                    <h3 className="text-xl font-bold text-slate-100">{profile.display_name}, {profile.age}</h3>
                    <p className="text-sm text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {profile.city}, {profile.country}
                    </p>
                  </div>
                  <p className="text-sm text-slate-300 line-clamp-3">{profile.bio}</p>
                  <div className="flex gap-2 flex-wrap">
                    {profile.interests?.slice(0, 3).map((interest, idx) => (
                      <span key={idx} className="px-2 py-1 bg-pink-500/20 text-pink-300 text-xs rounded-full">
                        {interest}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => likeProfile(profile.user_id)}
                      className="flex-1 bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                    >
                      <Heart className="w-4 h-4 mr-2" />
                      Like
                    </Button>
                    <Button
                      onClick={() => setSelectedProfile(profile)}
                      variant="outline"
                      className="border-slate-600 hover:border-pink-500 text-slate-300"
                    >
                      View
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {profiles.length === 0 && (
            <Card className="bg-slate-900/50 border-slate-700/50 p-12 text-center">
              <Heart className="w-16 h-16 mx-auto mb-4 text-slate-600" />
              <p className="text-slate-400">No profiles found. Try adjusting your preferences!</p>
            </Card>
          )}
        </TabsContent>

        {/* Matches Tab */}
        <TabsContent value="matches" className="space-y-4">
          {selectedMatch ? (
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Avatar className="w-12 h-12">
                    <AvatarFallback className="bg-gradient-to-br from-pink-500 to-red-500 text-white">
                      {selectedMatch.profile.display_name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-bold text-slate-100">{selectedMatch.profile.display_name}</h3>
                    <p className="text-xs text-slate-400">{selectedMatch.profile.city}</p>
                  </div>
                </div>
                <Button
                  onClick={() => setSelectedMatch(null)}
                  variant="outline"
                  size="sm"
                  className="border-slate-600"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Messages */}
              <div className="h-96 overflow-y-auto mb-4 space-y-3 p-4 bg-slate-950/50 rounded-lg border border-slate-800">
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender_id === myProfile.user_id ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[70%] rounded-lg p-3 ${
                      msg.sender_id === myProfile.user_id
                        ? 'bg-gradient-to-r from-pink-600 to-red-600 text-white'
                        : 'bg-slate-800 text-slate-100'
                    }`}>
                      <p className="text-sm">{msg.message}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {new Date(msg.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Message Input */}
              <div className="flex gap-2">
                <Input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Type a message..."
                  className="bg-slate-800 border-slate-600 text-slate-100"
                />
                <Button
                  onClick={sendMessage}
                  className="bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600 text-white"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {matches.map(match => (
                <Card 
                  key={match.match_id} 
                  className="bg-slate-900/50 border-slate-700/50 overflow-hidden cursor-pointer hover:border-pink-500/50 transition-all"
                  onClick={() => {
                    setSelectedMatch(match);
                    loadConversation(match.profile.user_id);
                  }}
                >
                  <div 
                    className="h-32 flex items-center justify-center"
                    style={{
                      backgroundImage: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.6)), url(${getRandomCoupleImage(match.profile.religious_section)})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                  >
                    <Avatar className="w-20 h-20 border-4 border-white/20">
                      <AvatarFallback className="bg-gradient-to-br from-pink-500 to-red-500 text-white text-2xl">
                        {match.profile.display_name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div>
                        <h3 className="font-bold text-slate-100">{match.profile.display_name}, {match.profile.age}</h3>
                        <p className="text-xs text-slate-400">{match.profile.city}</p>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 line-clamp-2">{match.profile.bio}</p>
                    <Button className="w-full mt-3 bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border-0">
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Send Message
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {matches.length === 0 && !selectedMatch && (
            <Card className="bg-slate-900/50 border-slate-700/50 p-12 text-center">
              <MessageCircle className="w-16 h-16 mx-auto mb-4 text-slate-600" />
              <p className="text-slate-400">No matches yet. Start liking profiles to find your match!</p>
            </Card>
          )}
        </TabsContent>

        {/* Groups Tab */}
        <TabsContent value="groups" className="space-y-4">
          <p className="text-slate-400 text-center py-8">Groups feature coming soon! Create and join communities based on your interests.</p>
        </TabsContent>

        {/* Events Tab */}
        <TabsContent value="events" className="space-y-4">
          <p className="text-slate-400 text-center py-8">Events feature coming soon! Host and attend local meetups and parties.</p>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TribeDating;
