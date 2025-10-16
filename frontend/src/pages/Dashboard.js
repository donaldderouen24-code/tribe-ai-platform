import { useState, lazy, Suspense } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { MessageSquare, Image, Code, Mic, LogOut, Sparkles, Send, Loader2, Brain, Globe, Music, Scale, FileText, Palette, Upload, Camera, X, Heart, Play, Bot, Columns, Maximize2, Download, BarChart3, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Avatar, AvatarImage, AvatarFallback } from '../components/ui/avatar';
import ShareButton from '../components/ShareButton';
import SplitScreenPanel from '../components/SplitScreenPanel';
import { shareBase64Image, shareText, downloadFile } from '../utils/shareUtils';
import { OfflineIndicator } from '../hooks/useOnlineStatus';

// Lazy load heavy components for better performance
const CriticalThinking = lazy(() => import('../components/CriticalThinking'));
const AlphaVoice = lazy(() => import('../components/AlphaVoice'));
const LanguageLearning = lazy(() => import('../components/LanguageLearning'));
const TribeAIMusic = lazy(() => import('../components/TribeAIMusic'));
const LawLibrary = lazy(() => import('../components/LawLibrary'));
const TribeOffice = lazy(() => import('../components/TribeOffice'));
const TribeStudio = lazy(() => import('../components/TribeStudio'));
const TribeDating = lazy(() => import('../components/TribeDating'));
const TribeTV = lazy(() => import('../components/TribeTV'));
const HelpBot = lazy(() => import('../components/HelpBot'));

// Loading component for lazy-loaded tabs
const TabLoader = () => (
  <div className="flex items-center justify-center h-96">
    <div className="text-center">
      <Loader2 className="w-12 h-12 animate-spin text-cyan-400 mx-auto mb-4" />
      <p className="text-slate-400">Loading...</p>
    </div>
  </div>
);

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

axios.defaults.withCredentials = true;

const Dashboard = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('chat');
  const [splitScreenMode, setSplitScreenMode] = useState(false);
  const [leftTab, setLeftTab] = useState('chat');
  const [rightTab, setRightTab] = useState('music');
  const [activeAudioPanel, setActiveAudioPanel] = useState('right'); // 'left' or 'right'
  
  // Chat state
  const [chatModel, setChatModel] = useState('gpt-5');
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSessionId, setChatSessionId] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [chatImage, setChatImage] = useState(null);
  
  // Image state
  const [imagePrompt, setImagePrompt] = useState('');
  const [generatedImages, setGeneratedImages] = useState([]);
  const [imageLoading, setImageLoading] = useState(false);
  
  // Code state
  const [codePrompt, setCodePrompt] = useState('');
  const [codeLanguage, setCodeLanguage] = useState('python');
  const [codeResponse, setCodeResponse] = useState('');
  const [codeLoading, setCodeLoading] = useState(false);

  // Translation state
  const [translationText, setTranslationText] = useState('');
  const [translationLanguage, setTranslationLanguage] = useState('es');
  const [translationResult, setTranslationResult] = useState('');
  const [translationLoading, setTranslationLoading] = useState(false);

  // User Stats state
  const [userStats, setUserStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Handle Chat
  const handleSendMessage = async () => {
    if (!chatMessage.trim()) return;
    
    const userMessage = chatMessage;
    setChatMessage('');
    setChatHistory(prev => [...prev, { role: 'user', content: userMessage }]);
    setChatLoading(true);
    setIsTyping(true);

    try {
      const response = await axios.post(`${API}/chat`, {
        message: userMessage,
        model: chatModel,
        session_id: chatSessionId
      });
      
      if (!chatSessionId) {
        setChatSessionId(response.data.session_id);
      }
      
      setChatHistory(prev => [...prev, { role: 'assistant', content: response.data.response }]);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send message');
    } finally {
      setChatLoading(false);
      setIsTyping(false);
    }
  };

  // Handle Voice Input for Chat
  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.error('Speech recognition not supported in this browser');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsRecording(true);
      toast.info('🎤 Listening...');
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setChatMessage(transcript);
      toast.success('Voice recognized!');
    };

    recognition.onerror = (event) => {
      setIsRecording(false);
      toast.error('Voice recognition error: ' + event.error);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
  };

  // Handle Chat Image Upload
  const handleChatImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setChatImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        toast.success('📸 Photo attached! Ask me anything about it.');
      };
      reader.readAsDataURL(file);
    }
  };

  // Remove chat image
  const removeChatImage = () => {
    setChatImage(null);
    toast.info('Photo removed');
  };

  // Handle Image Generation
  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    
    setImageLoading(true);
    try {
      const response = await axios.post(`${API}/image/generate`, {
        prompt: imagePrompt,
        number_of_images: 1
      });
      
      setGeneratedImages(prev => [{
        prompt: imagePrompt,
        image: response.data.images[0],
        timestamp: new Date().toLocaleTimeString()
      }, ...prev]);
      
      toast.success('Image generated successfully!');
      setImagePrompt('');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to generate image');
    } finally {
      setImageLoading(false);
    }
  };

  // Handle Code Assistance
  const handleCodeAssist = async () => {
    if (!codePrompt.trim()) return;
    
    setCodeLoading(true);
    try {
      const response = await axios.post(`${API}/code/assist`, {
        prompt: codePrompt,
        language: codeLanguage
      });
      
      setCodeResponse(response.data.response);
      toast.success('Code generated successfully!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to get code assistance');
    } finally {
      setCodeLoading(false);
    }
  };

  // Share generated image
  const handleShareImage = async (item) => {
    const fileName = `tribe-ai-image-${Date.now()}.png`;
    
    await shareBase64Image(
      item.image,
      fileName,
      'Tribe AI Generated Image',
      `Check out this AI-generated image! Prompt: ${item.prompt}`,
      async () => {
        // Fallback: download image
        const response = await fetch(`data:image/png;base64,${item.image}`);
        const blob = await response.blob();
        downloadFile(blob, fileName);
      }
    );
  };

  // Share chat conversation
  const handleShareChat = async () => {
    if (chatHistory.length === 0) {
      toast.error('No conversation to share');
      return;
    }

    // Format chat history as text
    const chatText = chatHistory.map(msg => 
      `${msg.role === 'user' ? 'You' : 'Alpha'}: ${msg.content}`
    ).join('\n\n');

    await shareText({
      title: 'Tribe AI Chat Conversation',
      text: `My conversation with Alpha AI:\n\n${chatText}`,
    });
  };

  // Export chat conversation
  const handleExportChat = async () => {
    if (!chatSessionId || chatHistory.length === 0) {
      toast.error('No conversation to export');
      return;
    }

    try {
      const response = await axios.post(`${API}/chat/export`, {
        session_id: chatSessionId,
        format: 'pdf'
      }, {
        responseType: 'blob'
      });

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chat-export-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('Chat conversation exported successfully!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to export chat');
    }
  };

  // Handle Translation
  const handleTranslation = async () => {
    if (!translationText.trim()) return;
    
    setTranslationLoading(true);
    try {
      const response = await axios.post(`${API}/chat`, {
        message: `Translate the following text to ${getLanguageName(translationLanguage)}: "${translationText}"`,
        model: chatModel,
        language: translationLanguage
      });
      
      setTranslationResult(response.data.response);
      toast.success('Translation completed!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to translate');
    } finally {
      setTranslationLoading(false);
    }
  };

  // Fetch User Stats
  const fetchUserStats = async () => {
    setStatsLoading(true);
    try {
      const response = await axios.get(`${API}/user/stats`);
      setUserStats(response.data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to fetch statistics');
    } finally {
      setStatsLoading(false);
    }
  };

  // Get language name
  const getLanguageName = (code) => {
    const languages = {
      es: 'Spanish',
      fr: 'French',
      de: 'German',
      it: 'Italian',
      pt: 'Portuguese',
      ru: 'Russian',
      ja: 'Japanese',
      ko: 'Korean',
      zh: 'Chinese',
      ar: 'Arabic',
      he: 'Hebrew'
    };
    return languages[code] || 'English';
  };

  // Toggle split screen
  const toggleSplitScreen = () => {
    if (!splitScreenMode) {
      setLeftTab(activeTab);
      setRightTab(activeTab === 'music' ? 'studio' : 'music');
    }
    setSplitScreenMode(!splitScreenMode);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Offline Indicator */}
      <OfflineIndicator />
      
      {/* Header */}
      <header className="border-b border-slate-800/50 backdrop-blur-sm sticky top-0 z-40 bg-slate-950/80">
        <nav className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-teal-500 rounded-lg flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <span className="text-2xl font-bold block" style={{ fontFamily: 'Orbitron, sans-serif' }}>
                <span className="bg-gradient-to-r from-cyan-400 via-teal-400 to-cyan-500 bg-clip-text text-transparent">Tribe</span>
                <span className="text-slate-200">AI</span>
              </span>
              <span className="text-xs text-slate-400">Created by Donald DeRouen</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <Button
              onClick={toggleSplitScreen}
              variant="outline"
              size="sm"
              className={`${
                splitScreenMode 
                  ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 border-0' 
                  : 'border-cyan-500/30 hover:border-cyan-500 text-cyan-400'
              }`}
              title="Split Screen Mode"
            >
              {splitScreenMode ? <Maximize2 className="w-4 h-4 mr-2" /> : <Columns className="w-4 h-4 mr-2" />}
              {splitScreenMode ? 'Exit Split' : 'Split Screen'}
            </Button>
            <div className="flex items-center gap-3 bg-slate-800/50 rounded-lg px-4 py-2 border border-slate-700/50">
              <Avatar className="w-8 h-8">
                <AvatarImage src={user.picture} />
                <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-teal-500 text-slate-950 text-sm font-semibold">
                  {user.name?.charAt(0) || user.email.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm text-slate-300">{user.name || user.email}</span>
            </div>
            <Button 
              onClick={onLogout}
              variant="outline"
              className="border-red-500/30 hover:border-red-500 text-red-400 hover:text-red-300 hover:bg-red-950/20"
              data-testid="logout-btn"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8" data-testid="dashboard-container">
        {splitScreenMode ? (
          /* Split Screen Layout */
          <div>
            {/* Audio Control Panel */}
            <div className="mb-4 bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Volume2 className="w-5 h-5 text-cyan-400" />
                  <span className="text-slate-300 font-medium">Audio Control</span>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setActiveAudioPanel('left')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                      activeAudioPanel === 'left'
                        ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950'
                        : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {activeAudioPanel === 'left' ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    <span className="text-sm font-medium">Left Panel</span>
                  </button>
                  <button
                    onClick={() => setActiveAudioPanel('right')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                      activeAudioPanel === 'right'
                        ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950'
                        : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {activeAudioPanel === 'right' ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    <span className="text-sm font-medium">Right Panel</span>
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {activeAudioPanel === 'left' 
                  ? '🔊 Audio playing from Left Panel' 
                  : '🔊 Audio playing from Right Panel'}
              </p>
            </div>

            {/* Split Screen Panels */}
            <div className="grid grid-cols-2 gap-4">
              {/* Left Panel */}
              <div className={`border-r border-slate-700/50 pr-4 ${activeAudioPanel !== 'left' ? 'opacity-60' : ''}`}>
                <Tabs value={leftTab} onValueChange={setLeftTab} className="w-full">
                  <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 w-full justify-start mb-4 overflow-x-auto">
                    <TabsTrigger value="music" className="text-xs"><Music className="w-3 h-3 mr-1" />Music</TabsTrigger>
                    <TabsTrigger value="studio" className="text-xs"><Palette className="w-3 h-3 mr-1" />Studio</TabsTrigger>
                    <TabsTrigger value="office" className="text-xs"><FileText className="w-3 h-3 mr-1" />Office</TabsTrigger>
                    <TabsTrigger value="law" className="text-xs"><Scale className="w-3 h-3 mr-1" />Law</TabsTrigger>
                  </TabsList>
                  <SplitScreenPanel tabValue={leftTab} audioEnabled={activeAudioPanel === 'left'} />
                </Tabs>
              </div>

              {/* Right Panel */}
              <div className={`pl-4 ${activeAudioPanel !== 'right' ? 'opacity-60' : ''}`}>
                <Tabs value={rightTab} onValueChange={setRightTab} className="w-full">
                  <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 w-full justify-start mb-4 overflow-x-auto">
                    <TabsTrigger value="music" className="text-xs"><Music className="w-3 h-3 mr-1" />Music</TabsTrigger>
                    <TabsTrigger value="studio" className="text-xs"><Palette className="w-3 h-3 mr-1" />Studio</TabsTrigger>
                    <TabsTrigger value="office" className="text-xs"><FileText className="w-3 h-3 mr-1" />Office</TabsTrigger>
                    <TabsTrigger value="law" className="text-xs"><Scale className="w-3 h-3 mr-1" />Law</TabsTrigger>
                  </TabsList>
                  <SplitScreenPanel tabValue={rightTab} audioEnabled={activeAudioPanel === 'right'} />
                </Tabs>
              </div>
            </div>
          </div>
        ) : (
          /* Normal Single Tab Layout */
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          {/* Two-Row Tab Layout */}
          <div className="space-y-2 mb-8">
            {/* First Row */}
            <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 w-full justify-start">
              <TabsTrigger value="chat" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950" data-testid="tab-chat">
                <MessageSquare className="w-4 h-4 mr-2" />
                Alpha Chat
              </TabsTrigger>
              <TabsTrigger value="image" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950" data-testid="tab-image">
                <Image className="w-4 h-4 mr-2" />
                Image Generator
              </TabsTrigger>
              <TabsTrigger value="code" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950" data-testid="tab-code">
                <Code className="w-4 h-4 mr-2" />
                Code Assistant
              </TabsTrigger>
              <TabsTrigger value="critical" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950" data-testid="tab-critical">
                <Brain className="w-4 h-4 mr-2" />
                Critical Thinking
              </TabsTrigger>
              <TabsTrigger value="voice" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-cyan-500 data-[state=active]:text-slate-950" data-testid="tab-voice">
                <Mic className="w-4 h-4 mr-2" />
                Alpha Voice
              </TabsTrigger>
            </TabsList>
            
            {/* Second Row */}
            <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 w-full justify-start overflow-x-auto">
              <TabsTrigger value="translate" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-emerald-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-translate">
                <Globe className="w-4 h-4 mr-2" />
                Translation
              </TabsTrigger>
              <TabsTrigger value="stats" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-yellow-500 data-[state=active]:to-orange-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-stats">
                <BarChart3 className="w-4 h-4 mr-2" />
                My Stats
              </TabsTrigger>
              <TabsTrigger value="dating" data-testid="tab-dating" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-red-500 data-[state=active]:text-white flex-shrink-0">
                <Heart className="w-4 h-4 mr-2" />
                Tribe Dating
              </TabsTrigger>
              <TabsTrigger value="tv" data-testid="tab-tv" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500 data-[state=active]:to-pink-500 data-[state=active]:text-white flex-shrink-0">
                <Play className="w-4 h-4 mr-2" />
                Tribe TV
              </TabsTrigger>
              <TabsTrigger value="help" data-testid="tab-help" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500 data-[state=active]:text-white flex-shrink-0">
                <Bot className="w-4 h-4 mr-2" />
                AI Help
              </TabsTrigger>
              <TabsTrigger value="language" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-language">
                <Globe className="w-4 h-4 mr-2" />
                Languages
              </TabsTrigger>
              <TabsTrigger value="music" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-pink-500 data-[state=active]:to-purple-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-music">
                <Music className="w-4 h-4 mr-2" />
                Music
              </TabsTrigger>
              <TabsTrigger value="law" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-law">
                <Scale className="w-4 h-4 mr-2" />
                Law
              </TabsTrigger>
              <TabsTrigger value="office" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-red-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-office">
                <FileText className="w-4 h-4 mr-2" />
                Office
              </TabsTrigger>
              <TabsTrigger value="studio" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-500 data-[state=active]:text-slate-950 flex-shrink-0" data-testid="tab-studio">
                <Palette className="w-4 h-4 mr-2" />
                Studio
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Chat Tab */}
          <TabsContent value="chat" className="space-y-6" data-testid="chat-panel">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
                  <span className="bg-gradient-to-r from-teal-400 to-cyan-400 bg-clip-text text-transparent">Alpha</span> Chat Assistant
                </h2>
                <div className="flex items-center gap-3">
                  {chatHistory.length > 0 && (
                    <>
                      <Button
                        onClick={handleExportChat}
                        variant="outline"
                        size="sm"
                        className="text-green-400 border-green-400/30 hover:border-green-400"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Export PDF
                      </Button>
                      <ShareButton
                        onClick={handleShareChat}
                        variant="outline"
                        size="sm"
                        className="text-cyan-400 border-cyan-400/30 hover:border-cyan-400"
                        label="Share Chat"
                      />
                    </>
                  )}
                  <Select value={chatModel} onValueChange={setChatModel}>
                    <SelectTrigger className="w-64 bg-slate-800 border-slate-600 text-slate-100">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-600">
                      <SelectItem value="gpt-5">GPT-5 (OpenAI)</SelectItem>
                      <SelectItem value="gpt-5-mini">GPT-5 Mini (OpenAI)</SelectItem>
                      <SelectItem value="claude-4-sonnet-20250514">Claude 4 Sonnet (Anthropic)</SelectItem>
                      <SelectItem value="gemini-2.5-pro">Gemini 2.5 Pro (Google)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Chat Messages */}
              <div className="h-96 overflow-y-auto mb-6 space-y-4 p-4 bg-slate-950/50 rounded-lg border border-slate-800" data-testid="chat-messages">
                {chatHistory.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-400">
                    <p>Start a conversation with Alpha...</p>
                  </div>
                ) : (
                  chatHistory.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-lg p-4 ${
                        msg.role === 'user' 
                          ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-slate-950' 
                          : 'bg-slate-800 text-slate-100 border border-slate-700'
                      }`}>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  ))
                )}
                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-slate-800 text-slate-100 border border-slate-700 rounded-lg p-4">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm text-slate-400">Alpha is typing...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Chat Input */}
              <div className="space-y-3">
                {/* Image Preview */}
                {chatImage && (
                  <div className="relative inline-block">
                    <img 
                      src={URL.createObjectURL(chatImage)} 
                      alt="Attached" 
                      className="h-24 w-24 object-cover rounded-lg border-2 border-cyan-500"
                    />
                    <button
                      onClick={removeChatImage}
                      className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <p className="text-xs text-slate-400 mt-1">📸 Photo attached</p>
                  </div>
                )}
                
                {/* Input Area */}
                <div className="flex gap-3">
                  <Textarea 
                    placeholder="Type your message, use voice input, or attach a photo..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400 resize-none"
                    rows={3}
                    data-testid="chat-input"
                  />
                  <div className="flex flex-col gap-2">
                    {/* Camera Button */}
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleChatImageUpload}
                        className="hidden"
                      />
                      <Button 
                        type="button"
                        disabled={chatLoading}
                        className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 h-auto px-6 w-full"
                      >
                        <Camera className="w-5 h-5" />
                      </Button>
                    </label>
                    
                    {/* Voice Button */}
                    <Button 
                      onClick={handleVoiceInput}
                      disabled={isRecording || chatLoading}
                      className={`${isRecording ? 'bg-red-500 hover:bg-red-600' : 'bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600'} text-white border-0 h-auto px-6`}
                      data-testid="voice-input-btn"
                    >
                      <Mic className={`w-5 h-5 ${isRecording ? 'animate-pulse' : ''}`} />
                    </Button>
                    
                    {/* Send Button */}
                    <Button 
                      onClick={handleSendMessage}
                      disabled={chatLoading || (!chatMessage.trim() && !chatImage)}
                      className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 border-0 h-auto px-6"
                      data-testid="send-message-btn"
                    >
                      <Send className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* Image Tab */}
          <TabsContent value="image" className="space-y-6" data-testid="image-panel">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <h2 className="text-2xl font-bold text-slate-100 mb-6" style={{ fontFamily: 'Orbitron, sans-serif' }}>AI Image Generator</h2>
              
              <div className="space-y-4 mb-6">
                <Textarea 
                  placeholder="Describe the image you want to create..."
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400"
                  rows={4}
                  data-testid="image-prompt-input"
                />
                
                {/* Camera Upload Option */}
                <div className="flex gap-3">
                  <label className="flex-1 cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          toast.success('📸 Photo captured! You can describe what to generate based on it.');
                        }
                      }}
                    />
                    <div className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-lg hover:border-purple-500/50 transition-all">
                      <Image className="w-5 h-5 text-purple-400" />
                      <span className="text-sm text-purple-300">Take Photo</span>
                    </div>
                  </label>
                  <label className="flex-1 cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          toast.success('🖼️ Image uploaded! Describe what you want to create.');
                        }
                      }}
                    />
                    <div className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 border border-blue-500/30 rounded-lg hover:border-blue-500/50 transition-all">
                      <Upload className="w-5 h-5 text-blue-400" />
                      <span className="text-sm text-blue-300">Upload Image</span>
                    </div>
                  </label>
                </div>
                
                <Button 
                  onClick={handleGenerateImage}
                  disabled={imageLoading || !imagePrompt.trim()}
                  className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 border-0 w-full py-6"
                  data-testid="generate-image-btn"
                >
                  {imageLoading ? (
                    <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Generating...</>
                  ) : (
                    <><Image className="w-5 h-5 mr-2" /> Generate Image</>
                  )}
                </Button>
              </div>
              
              {/* Generated Images */}
              <div className="space-y-6" data-testid="generated-images">
                {generatedImages.map((item, idx) => (
                  <div key={idx} className="bg-slate-950/50 rounded-lg p-4 border border-slate-800">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm text-slate-400">{item.prompt}</p>
                      <span className="text-xs text-slate-500">{item.timestamp}</span>
                    </div>
                    <img 
                      src={`data:image/png;base64,${item.image}`}
                      alt={item.prompt}
                      className="w-full rounded-lg mb-3"
                    />
                    <ShareButton
                      onClick={() => handleShareImage(item)}
                      className="w-full bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 border-0"
                      label="Share Image"
                    />
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          {/* Code Tab */}
          <TabsContent value="code" className="space-y-6" data-testid="code-panel">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>AI Code Assistant</h2>
                <Select value={codeLanguage} onValueChange={setCodeLanguage}>
                  <SelectTrigger className="w-48 bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="python">Python</SelectItem>
                    <SelectItem value="javascript">JavaScript</SelectItem>
                    <SelectItem value="typescript">TypeScript</SelectItem>
                    <SelectItem value="java">Java</SelectItem>
                    <SelectItem value="cpp">C++</SelectItem>
                    <SelectItem value="go">Go</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid md:grid-cols-2 gap-6">
                {/* Input */}
                <div className="space-y-4">
                  <label className="text-sm text-slate-400">Describe what you need</label>
                  <Textarea 
                    placeholder="E.g., Create a function to sort an array..."
                    value={codePrompt}
                    onChange={(e) => setCodePrompt(e.target.value)}
                    className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400 h-64"
                    data-testid="code-prompt-input"
                  />
                  <Button 
                    onClick={handleCodeAssist}
                    disabled={codeLoading || !codePrompt.trim()}
                    className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 border-0 w-full py-6"
                    data-testid="generate-code-btn"
                  >
                    {codeLoading ? (
                      <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Generating...</>
                    ) : (
                      <><Code className="w-5 h-5 mr-2" /> Generate Code</>
                    )}
                  </Button>
                </div>
                
                {/* Output */}
                <div className="space-y-4">
                  <label className="text-sm text-slate-400">Generated Code</label>
                  <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800 h-64 overflow-auto" data-testid="code-output">
                    {codeResponse ? (
                      <pre className="text-sm text-cyan-400 whitespace-pre-wrap font-mono">
                        <code>{codeResponse}</code>
                      </pre>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-400">
                        <p>Code will appear here...</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* Critical Thinking Tab */}
          <TabsContent value="critical" data-testid="critical-panel">
            <Suspense fallback={<TabLoader />}>
              <CriticalThinking />
            </Suspense>
          </TabsContent>

          {/* Alpha Voice Assistant Tab */}
          <TabsContent value="voice" data-testid="voice-panel">
            <Suspense fallback={<TabLoader />}>
              <AlphaVoice />
            </Suspense>
          </TabsContent>

          {/* Language Learning Tab */}
          <TabsContent value="language" data-testid="language-panel">
            <Suspense fallback={<TabLoader />}>
              <LanguageLearning />
            </Suspense>
          </TabsContent>

          {/* Tribe AI Music Tab */}
          <TabsContent value="music" data-testid="music-panel">
            <Suspense fallback={<TabLoader />}>
              <TribeAIMusic />
            </Suspense>
          </TabsContent>

          {/* Law Library Tab */}
          <TabsContent value="law" data-testid="law-panel">
            <Suspense fallback={<TabLoader />}>
              <LawLibrary />
            </Suspense>
          </TabsContent>

          {/* Tribe Office Tab */}
          <TabsContent value="office" data-testid="office-panel">
            <Suspense fallback={<TabLoader />}>
              <TribeOffice />
            </Suspense>
          </TabsContent>

          {/* Tribe Studio Tab */}
          <TabsContent value="studio" data-testid="studio-panel">
            <Suspense fallback={<TabLoader />}>
              <TribeStudio />
            </Suspense>
          </TabsContent>

          {/* Tribe Dating Tab */}
          <TabsContent value="dating" data-testid="dating-panel">
            <Suspense fallback={<TabLoader />}>
              <TribeDating />
            </Suspense>
          </TabsContent>

          {/* Tribe TV Tab */}
          <TabsContent value="tv" data-testid="tv-panel">
            <Suspense fallback={<TabLoader />}>
              <TribeTV />
            </Suspense>
          </TabsContent>

          {/* AI Help Bot Tab */}
          <TabsContent value="help" data-testid="help-panel">
            <Suspense fallback={<TabLoader />}>
              <HelpBot />
            </Suspense>
          </TabsContent>

          {/* Translation Tab */}
          <TabsContent value="translate" data-testid="translate-panel">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <h2 className="text-2xl font-bold text-slate-100 mb-6" style={{ fontFamily: 'Orbitron, sans-serif' }}>
                <span className="bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">AI</span> Translation
              </h2>
              
              <div className="grid md:grid-cols-2 gap-6">
                {/* Input */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm text-slate-400">Target Language</label>
                    <Select value={translationLanguage} onValueChange={setTranslationLanguage}>
                      <SelectTrigger className="w-full bg-slate-800 border-slate-600 text-slate-100">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-600">
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                        <SelectItem value="it">Italian</SelectItem>
                        <SelectItem value="pt">Portuguese</SelectItem>
                        <SelectItem value="ru">Russian</SelectItem>
                        <SelectItem value="ja">Japanese</SelectItem>
                        <SelectItem value="ko">Korean</SelectItem>
                        <SelectItem value="zh">Chinese</SelectItem>
                        <SelectItem value="ar">Arabic</SelectItem>
                        <SelectItem value="he">Hebrew</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-sm text-slate-400">Text to Translate</label>
                    <Textarea 
                      placeholder="Enter text to translate..."
                      value={translationText}
                      onChange={(e) => setTranslationText(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400 h-64"
                      data-testid="translation-input"
                    />
                  </div>
                  
                  <Button 
                    onClick={handleTranslation}
                    disabled={translationLoading || !translationText.trim()}
                    className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white border-0 w-full py-6"
                    data-testid="translate-btn"
                  >
                    {translationLoading ? (
                      <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Translating...</>
                    ) : (
                      <><Globe className="w-5 h-5 mr-2" /> Translate</>
                    )}
                  </Button>
                </div>
                
                {/* Output */}
                <div className="space-y-4">
                  <label className="text-sm text-slate-400">Translation Result</label>
                  <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800 h-80 overflow-auto" data-testid="translation-output">
                    {translationResult ? (
                      <p className="text-slate-100 whitespace-pre-wrap">{translationResult}</p>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-400">
                        <p>Translation will appear here...</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* User Stats Tab */}
          <TabsContent value="stats" data-testid="stats-panel">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
                  <span className="bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">Usage</span> Statistics
                </h2>
                <Button
                  onClick={fetchUserStats}
                  disabled={statsLoading}
                  variant="outline"
                  size="sm"
                  className="border-cyan-500/30 hover:border-cyan-500 text-cyan-400"
                >
                  {statsLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Refresh
                </Button>
              </div>
              
              {!userStats && !statsLoading && (
                <div className="text-center py-12">
                  <BarChart3 className="w-16 h-16 mx-auto mb-4 text-slate-600" />
                  <p className="text-slate-400 mb-4">Click refresh to load your statistics</p>
                </div>
              )}

              {statsLoading && (
                <div className="text-center py-12">
                  <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-cyan-400" />
                  <p className="text-slate-400">Loading statistics...</p>
                </div>
              )}

              {userStats && (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Total Chats */}
                  <Card className="bg-slate-800/50 border-slate-700/50 p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-cyan-400 to-teal-500 rounded-lg flex items-center justify-center">
                        <MessageSquare className="w-6 h-6 text-slate-950" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Total Chats</p>
                        <p className="text-2xl font-bold text-slate-100">{userStats.total_chats || 0}</p>
                      </div>
                    </div>
                  </Card>

                  {/* Total Images */}
                  <Card className="bg-slate-800/50 border-slate-700/50 p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-purple-400 to-pink-500 rounded-lg flex items-center justify-center">
                        <Image className="w-6 h-6 text-slate-950" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Images Generated</p>
                        <p className="text-2xl font-bold text-slate-100">{userStats.total_images || 0}</p>
                      </div>
                    </div>
                  </Card>

                  {/* Total Code Assists */}
                  <Card className="bg-slate-800/50 border-slate-700/50 p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg flex items-center justify-center">
                        <Code className="w-6 h-6 text-slate-950" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Code Assists</p>
                        <p className="text-2xl font-bold text-slate-100">{userStats.total_code || 0}</p>
                      </div>
                    </div>
                  </Card>

                  {/* Member Since */}
                  <Card className="bg-slate-800/50 border-slate-700/50 p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-lg flex items-center justify-center">
                        <Sparkles className="w-6 h-6 text-slate-950" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Member Since</p>
                        <p className="text-lg font-bold text-slate-100">
                          {userStats.member_since ? new Date(userStats.member_since).toLocaleDateString() : 'N/A'}
                        </p>
                      </div>
                    </div>
                  </Card>

                  {/* Most Used Model */}
                  <Card className="bg-slate-800/50 border-slate-700/50 p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-orange-400 to-red-500 rounded-lg flex items-center justify-center">
                        <Brain className="w-6 h-6 text-slate-950" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Favorite Model</p>
                        <p className="text-lg font-bold text-slate-100">{userStats.most_used_model || 'N/A'}</p>
                      </div>
                    </div>
                  </Card>

                  {/* Total Sessions */}
                  <Card className="bg-slate-800/50 border-slate-700/50 p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-pink-400 to-purple-500 rounded-lg flex items-center justify-center">
                        <BarChart3 className="w-6 h-6 text-slate-950" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-400">Active Sessions</p>
                        <p className="text-2xl font-bold text-slate-100">{userStats.total_sessions || 0}</p>
                      </div>
                    </div>
                  </Card>
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
        )}
      </main>
    </div>
  );
};

export default Dashboard;