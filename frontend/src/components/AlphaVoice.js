import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Mic, MicOff, Volume2, VolumeX, Settings, Sparkles, MessageSquare } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Slider } from './ui/slider';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

axios.defaults.withCredentials = true;

const AlphaVoice = () => {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [conversation, setConversation] = useState([]);
  const [selectedModel, setSelectedModel] = useState('gpt-5');
  const [selectedVoice, setSelectedVoice] = useState(0);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [speechRate, setSpeechRate] = useState(1);
  const [speechPitch, setSpeechPitch] = useState(1);
  const [volume, setVolume] = useState(1);
  const [showSettings, setShowSettings] = useState(false);

  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  // Initialize Speech Recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = async (event) => {
        const speechResult = event.results[0][0].transcript;
        setTranscript(speechResult);
        setIsListening(false);
        
        // Add user message to conversation
        setConversation(prev => [...prev, { role: 'user', content: speechResult }]);
        
        // Send to AI
        await sendToAI(speechResult);
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        toast.error('Voice recognition error. Please try again.');
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    } else {
      toast.error('Speech recognition not supported in this browser. Please use Chrome, Edge, or Safari.');
    }

    // Load available voices
    const loadVoices = () => {
      const voices = synthRef.current.getVoices();
      setAvailableVoices(voices);
      if (voices.length > 0 && selectedVoice === 0) {
        // Try to select a good default voice
        const defaultVoice = voices.findIndex(v => v.name.includes('Google') || v.name.includes('Microsoft'));
        setSelectedVoice(defaultVoice >= 0 ? defaultVoice : 0);
      }
    };

    loadVoices();
    synthRef.current.onvoiceschanged = loadVoices;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      synthRef.current.cancel();
    };
  }, []);

  const startListening = () => {
    if (recognitionRef.current) {
      setTranscript('');
      setIsListening(true);
      recognitionRef.current.start();
      toast.info('Listening... Speak now!');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  const sendToAI = async (text) => {
    try {
      const response = await axios.post(`${API}/chat`, {
        message: text,
        model: selectedModel
      });

      const aiResponse = response.data.response;
      
      // Add AI response to conversation
      setConversation(prev => [...prev, { role: 'assistant', content: aiResponse }]);
      
      // Speak the response
      speakText(aiResponse);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to get response from Alpha');
    }
  };

  const speakText = (text) => {
    // Cancel any ongoing speech
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = availableVoices[selectedVoice];
    utterance.rate = speechRate;
    utterance.pitch = speechPitch;
    utterance.volume = volume;

    utterance.onstart = () => {
      setIsSpeaking(true);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
    };

    utterance.onerror = (event) => {
      console.error('Speech synthesis error:', event.error);
      setIsSpeaking(false);
      toast.error('Failed to speak response');
    };

    synthRef.current.speak(utterance);
  };

  const stopSpeaking = () => {
    synthRef.current.cancel();
    setIsSpeaking(false);
  };

  const clearConversation = () => {
    setConversation([]);
    setTranscript('');
  };

  return (
    <div className="space-y-6" data-testid="alpha-voice-container">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 bg-gradient-to-br from-teal-500/20 to-cyan-500/20 rounded-2xl flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-teal-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="bg-gradient-to-r from-teal-400 to-cyan-400 bg-clip-text text-transparent">Alpha</span>
            </h2>
            <p className="text-slate-400 text-sm">Your Voice AI Assistant</p>
          </div>
        </div>
        <Button
          onClick={() => setShowSettings(!showSettings)}
          variant="outline"
          className="border-teal-500/30 hover:border-teal-500 text-teal-400 hover:bg-teal-950/20"
        >
          <Settings className="w-4 h-4 mr-2" />
          Settings
        </Button>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <Card className="bg-slate-900/50 border-slate-700/50 p-6 space-y-4">
          <h3 className="text-lg font-bold text-slate-100 mb-4">Voice Settings</h3>
          
          <div>
            <label className="text-sm text-slate-400 mb-2 block">AI Model</label>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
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

          <div>
            <label className="text-sm text-slate-400 mb-2 block">Voice</label>
            <Select value={selectedVoice.toString()} onValueChange={(val) => setSelectedVoice(parseInt(val))}>
              <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-600 max-h-60">
                {availableVoices.map((voice, index) => (
                  <SelectItem key={index} value={index.toString()}>
                    {voice.name} ({voice.lang})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm text-slate-400 mb-2 block">Speech Rate: {speechRate.toFixed(1)}</label>
            <Slider
              value={[speechRate]}
              onValueChange={(val) => setSpeechRate(val[0])}
              min={0.5}
              max={2}
              step={0.1}
              className="bg-slate-800"
            />
          </div>

          <div>
            <label className="text-sm text-slate-400 mb-2 block">Speech Pitch: {speechPitch.toFixed(1)}</label>
            <Slider
              value={[speechPitch]}
              onValueChange={(val) => setSpeechPitch(val[0])}
              min={0.5}
              max={2}
              step={0.1}
              className="bg-slate-800"
            />
          </div>

          <div>
            <label className="text-sm text-slate-400 mb-2 block">Volume: {(volume * 100).toFixed(0)}%</label>
            <Slider
              value={[volume]}
              onValueChange={(val) => setVolume(val[0])}
              min={0}
              max={1}
              step={0.1}
              className="bg-slate-800"
            />
          </div>
        </Card>
      )}

      {/* Main Voice Interface */}
      <Card className="bg-slate-900/50 border-slate-700/50 p-8">
        <div className="text-center space-y-6">
          {/* Voice Animation */}
          <div className="relative w-48 h-48 mx-auto">
            <div className={`absolute inset-0 rounded-full bg-gradient-to-br from-teal-500/20 to-cyan-500/20 flex items-center justify-center ${
              isListening || isSpeaking ? 'animate-pulse' : ''
            }`}>
              <div className={`w-36 h-36 rounded-full bg-gradient-to-br from-teal-500/30 to-cyan-500/30 flex items-center justify-center ${
                isListening || isSpeaking ? 'animate-pulse' : ''
              }`}>
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center">
                  {isSpeaking ? (
                    <Volume2 className="w-12 h-12 text-slate-950 animate-pulse" />
                  ) : isListening ? (
                    <Mic className="w-12 h-12 text-slate-950 animate-pulse" />
                  ) : (
                    <Sparkles className="w-12 h-12 text-slate-950" />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Status Text */}
          <div className="min-h-12">
            {isListening && (
              <p className="text-teal-400 text-lg font-medium animate-pulse">Listening...</p>
            )}
            {isSpeaking && (
              <p className="text-cyan-400 text-lg font-medium animate-pulse">Alpha is speaking...</p>
            )}
            {!isListening && !isSpeaking && (
              <p className="text-slate-400 text-lg">Press the button and speak to Alpha</p>
            )}
          </div>

          {/* Control Buttons */}
          <div className="flex gap-4 justify-center">
            {!isListening ? (
              <Button
                onClick={startListening}
                disabled={isSpeaking}
                className="bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-slate-950 border-0 px-8 py-6 text-lg"
                data-testid="start-listening-btn"
              >
                <Mic className="w-6 h-6 mr-2" />
                Talk to Alpha
              </Button>
            ) : (
              <Button
                onClick={stopListening}
                className="bg-red-500 hover:bg-red-600 text-white border-0 px-8 py-6 text-lg"
                data-testid="stop-listening-btn"
              >
                <MicOff className="w-6 h-6 mr-2" />
                Stop
              </Button>
            )}

            {isSpeaking && (
              <Button
                onClick={stopSpeaking}
                variant="outline"
                className="border-red-500/50 hover:border-red-500 text-red-400 hover:bg-red-950/20 px-8 py-6"
                data-testid="stop-speaking-btn"
              >
                <VolumeX className="w-6 h-6 mr-2" />
                Stop Speaking
              </Button>
            )}
          </div>

          {/* Current Transcript */}
          {transcript && (
            <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800">
              <p className="text-sm text-slate-400 mb-2">You said:</p>
              <p className="text-slate-100">{transcript}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Conversation History */}
      {conversation.length > 0 && (
        <Card className="bg-slate-900/50 border-slate-700/50 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-teal-400" />
              Conversation History
            </h3>
            <Button
              onClick={clearConversation}
              variant="outline"
              size="sm"
              className="border-slate-600 hover:border-slate-500 text-slate-400"
            >
              Clear
            </Button>
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto">
            {conversation.map((msg, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-lg ${
                  msg.role === 'user'
                    ? 'bg-teal-900/20 border border-teal-500/30 ml-8'
                    : 'bg-slate-800/50 border border-slate-700/50 mr-8'
                }`}
              >
                <p className="text-xs text-slate-400 mb-1">
                  {msg.role === 'user' ? 'You' : 'Alpha'}
                </p>
                <p className="text-slate-100 text-sm">{msg.content}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Help Text */}
      <Card className="bg-gradient-to-br from-teal-500/10 to-cyan-500/10 border-teal-500/20 p-4">
        <p className="text-sm text-slate-300">
          <strong className="text-teal-400">💡 Tip:</strong> Click "Talk to Alpha", speak clearly, and Alpha will respond with voice! 
          Adjust voice settings above to customize Alpha's voice, speed, and pitch.
        </p>
      </Card>
    </div>
  );
};

export default AlphaVoice;