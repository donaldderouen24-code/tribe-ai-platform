import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Globe, BookOpen, Mic, Volume2, Play, Award, Target, MessageCircle, Loader2, Pause, RotateCw } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Input } from './ui/input';
import { Slider } from './ui/slider';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

axios.defaults.withCredentials = true;

const LanguageLearning = () => {
  const [selectedLanguage, setSelectedLanguage] = useState('spanish');
  const [selectedLevel, setSelectedLevel] = useState('beginner');
  const [lessonType, setLessonType] = useState('vocabulary');
  const [lessonTopic, setLessonTopic] = useState('');
  const [currentLesson, setCurrentLesson] = useState('');
  const [lessonLoading, setLessonLoading] = useState(false);

  const [practicePhrase, setPracticePhrase] = useState('');
  const [practiceFeedback, setPracticeFeedback] = useState('');
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [userTranscript, setUserTranscript] = useState('');

  const [conversationMessages, setConversationMessages] = useState([]);
  const [conversationInput, setConversationInput] = useState('');
  const [conversationLoading, setConversationLoading] = useState(false);
  
  // Voice conversation state
  const [isConversationActive, setIsConversationActive] = useState(false);
  const [isListeningConversation, setIsListeningConversation] = useState(false);
  const [conversationSessionId, setConversationSessionId] = useState(null);

  // New state for repeat functionality
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [repeatCount, setRepeatCount] = useState(3);
  const [currentRepeat, setCurrentRepeat] = useState(0);
  const [repeatDelay, setRepeatDelay] = useState(1.5);
  const [currentUtterance, setCurrentUtterance] = useState(null);
  const repeatIntervalRef = useRef(null);

  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  const languages = {
    spanish: { name: 'Spanish', flag: '🇪🇸', code: 'es', fullCode: 'es-ES' },
    french: { name: 'French', flag: '🇫🇷', code: 'fr', fullCode: 'fr-FR' },
    hebrew: { name: 'Hebrew', flag: '🇮🇱', code: 'he', fullCode: 'he-IL' },
    english: { name: 'English', flag: '🇺🇸', code: 'en', fullCode: 'en-US' }
  };

  // Initialize Speech Recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.maxAlternatives = 1;

      recognitionRef.current.onstart = () => {
        console.log('Speech recognition started');
      };

      recognitionRef.current.onresult = (event) => {
        const last = event.results.length - 1;
        const speechResult = event.results[last][0].transcript;
        
        console.log('Speech recognized:', speechResult);
        
        // Check if this is for conversation mode
        if (isConversationActive) {
          if (event.results[last].isFinal) {
            setIsListeningConversation(false);
            handleVoiceConversation(speechResult);
          }
        } else {
          if (event.results[last].isFinal) {
            setUserTranscript(speechResult);
            setIsListening(false);
          }
        }
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        setIsListeningConversation(false);
        
        if (event.error === 'not-allowed') {
          toast.error('Microphone access denied. Please allow microphone access in your browser settings.');
        } else if (event.error === 'no-speech') {
          console.log('No speech detected, will retry...');
          // Don't show error for no-speech, just retry
          if (isConversationActive) {
            setTimeout(() => startConversationListening(), 500);
          }
        } else {
          toast.error(`Voice error: ${event.error}`);
        }
      };

      recognitionRef.current.onend = () => {
        console.log('Speech recognition ended');
        setIsListening(false);
        setIsListeningConversation(false);
      };
    } else {
      toast.error('Speech recognition not supported in this browser. Please use Chrome, Edge, or Safari.');
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.log('Recognition cleanup error:', e);
        }
      }
      stopSpeaking();
      if (repeatIntervalRef.current) {
        clearTimeout(repeatIntervalRef.current);
      }
    };
  }, []);

  const speakText = (text, lang) => {
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languages[lang]?.code || 'en-US';
    utterance.rate = 0.9;
    synthRef.current.speak(utterance);
  };

  const speakWithRepeat = (text, lang, times = repeatCount) => {
    stopSpeaking(); // Stop any ongoing speech
    setIsSpeaking(true);
    setIsPaused(false);
    setCurrentRepeat(1);

    const speakOnce = (iteration) => {
      if (iteration > times) {
        setIsSpeaking(false);
        setCurrentRepeat(0);
        return;
      }

      setCurrentRepeat(iteration);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = languages[lang]?.code || 'en-US';
      utterance.rate = 0.85; // Slightly slower for learning
      utterance.pitch = 1;
      
      utterance.onend = () => {
        if (iteration < times) {
          // Pause between repetitions
          repeatIntervalRef.current = setTimeout(() => {
            speakOnce(iteration + 1);
          }, repeatDelay * 1000);
        } else {
          setIsSpeaking(false);
          setCurrentRepeat(0);
          toast.success('Practice complete!');
        }
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        setCurrentRepeat(0);
        toast.error('Speech error occurred');
      };

      setCurrentUtterance(utterance);
      synthRef.current.speak(utterance);
    };

    speakOnce(1);
  };

  const pauseSpeaking = () => {
    if (synthRef.current.speaking && !synthRef.current.paused) {
      synthRef.current.pause();
      setIsPaused(true);
      if (repeatIntervalRef.current) {
        clearTimeout(repeatIntervalRef.current);
      }
    }
  };

  const resumeSpeaking = () => {
    if (synthRef.current.paused) {
      synthRef.current.resume();
      setIsPaused(false);
    }
  };

  const stopSpeaking = () => {
    synthRef.current.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
    setCurrentRepeat(0);
    if (repeatIntervalRef.current) {
      clearTimeout(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
  };

  const startListening = (lang) => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = languages[lang]?.code + '-' + languages[lang]?.code.toUpperCase();
      setUserTranscript('');
      setIsListening(true);
      recognitionRef.current.start();
    }
  };

  const handleGetLesson = async () => {
    setLessonLoading(true);
    try {
      const response = await axios.post(`${API}/language-learning/lesson`, {
        language: selectedLanguage,
        level: selectedLevel,
        lesson_type: lessonType,
        topic: lessonTopic || undefined
      });

      setCurrentLesson(response.data.lesson);
      toast.success('Lesson loaded! Alpha will teach you now.');
      
      // Alpha speaks the lesson
      speakText(response.data.lesson, selectedLanguage);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to load lesson');
    } finally {
      setLessonLoading(false);
    }
  };

  const handlePracticePhrase = async () => {
    if (!practicePhrase.trim()) {
      toast.error('Please enter a phrase to practice');
      return;
    }

    setPracticeLoading(true);
    try {
      const response = await axios.post(`${API}/language-learning/practice`, {
        language: selectedLanguage,
        phrase: practicePhrase,
        user_attempt: userTranscript || undefined
      });

      setPracticeFeedback(response.data.feedback);
      
      // Alpha speaks the feedback first
      speakText(response.data.feedback, 'english');
      
      if (!userTranscript) {
        // Then repeat the phrase multiple times for practice
        setTimeout(() => {
          speakWithRepeat(practicePhrase, selectedLanguage, repeatCount);
        }, 3000);
      }
      
      setUserTranscript('');
      toast.success('Alpha is teaching you!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Practice failed');
    } finally {
      setPracticeLoading(false);
    }
  };

  const handleConversation = async () => {
    if (!conversationInput.trim()) return;

    const userMessage = conversationInput;
    setConversationInput('');
    setConversationMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setConversationLoading(true);

    try {
      const response = await axios.post(`${API}/language-learning/conversation`, {
        message: userMessage,
        language: languages[selectedLanguage].code,
        session_id: conversationSessionId
      });

      const alphaResponse = response.data.response;
      setConversationMessages(prev => [...prev, { role: 'assistant', content: alphaResponse }]);
      
      // Alpha speaks the response in target language
      speakText(alphaResponse, selectedLanguage);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Conversation failed');
    } finally {
      setConversationLoading(false);
    }
  };

  const startConversationListening = () => {
    if (!recognitionRef.current) {
      toast.error('Speech recognition not available');
      return;
    }

    // Stop any existing recognition
    try {
      recognitionRef.current.stop();
    } catch (e) {
      console.log('Stop error (expected):', e);
    }

    // Wait a bit then start
    setTimeout(() => {
      if (!isConversationActive) return;

      try {
        recognitionRef.current.lang = languages[selectedLanguage]?.fullCode || 'en-US';
        console.log('Starting recognition with lang:', recognitionRef.current.lang);
        setIsListeningConversation(true);
        recognitionRef.current.start();
        console.log('Recognition started successfully');
      } catch (error) {
        console.error('Recognition start error:', error);
        setIsListeningConversation(false);
        toast.error('Could not start voice recognition. Please try again.');
      }
    }, 300);
  };

  const handleVoiceConversation = async (spokenText) => {
    if (!spokenText.trim()) {
      console.log('Empty transcript, restarting listening...');
      if (isConversationActive) {
        setTimeout(() => startConversationListening(), 500);
      }
      return;
    }

    console.log('Processing spoken text:', spokenText);

    // Add user message
    setConversationMessages(prev => [...prev, { role: 'user', content: spokenText }]);
    setConversationLoading(true);

    try {
      const response = await axios.post(`${API}/language-learning/conversation`, {
        message: spokenText,
        language: languages[selectedLanguage].code,
        session_id: conversationSessionId
      });

      const alphaResponse = response.data.response;
      console.log('Alpha response:', alphaResponse);
      setConversationMessages(prev => [...prev, { role: 'assistant', content: alphaResponse }]);
      
      // Alpha speaks the response in target language
      const utterance = new SpeechSynthesisUtterance(alphaResponse);
      utterance.lang = languages[selectedLanguage]?.fullCode || 'en-US';
      utterance.rate = 0.9;
      
      utterance.onstart = () => {
        console.log('Alpha started speaking');
      };

      utterance.onend = () => {
        console.log('Alpha finished speaking');
        setConversationLoading(false);
        // Continue listening if conversation is still active
        if (isConversationActive) {
          console.log('Restarting listening...');
          setTimeout(() => {
            startConversationListening();
          }, 1000);
        }
      };

      utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
        setConversationLoading(false);
        toast.error('Speech synthesis error');
        // Still try to continue listening
        if (isConversationActive) {
          setTimeout(() => startConversationListening(), 1000);
        }
      };

      synthRef.current.speak(utterance);
      
    } catch (error) {
      console.error('Conversation error:', error);
      toast.error(error.response?.data?.detail || 'Conversation failed');
      setConversationLoading(false);
      // Retry listening
      if (isConversationActive) {
        setTimeout(() => startConversationListening(), 1000);
      }
    }
  };

  const startVoiceConversation = () => {
    // Check microphone permission first
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(() => {
        console.log('Microphone permission granted');
        setIsConversationActive(true);
        setConversationSessionId(Date.now().toString());
        setConversationMessages([]);
        toast.success(`Voice conversation started! Speak in ${languages[selectedLanguage].name}`, {
          duration: 3000
        });
        
        // Start with Alpha greeting
        const greeting = selectedLanguage === 'spanish' ? '¡Hola! ¿Cómo estás?' :
                        selectedLanguage === 'french' ? 'Bonjour! Comment allez-vous?' :
                        selectedLanguage === 'hebrew' ? 'שלום! מה שלומך?' :
                        'Hello! How are you?';
        
        setConversationMessages([{ role: 'assistant', content: greeting }]);
        
        const utterance = new SpeechSynthesisUtterance(greeting);
        utterance.lang = languages[selectedLanguage]?.fullCode || 'en-US';
        utterance.rate = 0.9;
        
        utterance.onend = () => {
          console.log('Greeting finished, starting to listen...');
          // Start listening after greeting
          setTimeout(() => {
            startConversationListening();
          }, 1000);
        };
        
        utterance.onerror = (event) => {
          console.error('Greeting speech error:', event);
          // Still try to start listening
          setTimeout(() => {
            startConversationListening();
          }, 1000);
        };
        
        synthRef.current.speak(utterance);
      })
      .catch((error) => {
        console.error('Microphone permission error:', error);
        toast.error('Microphone permission denied. Please allow microphone access and try again.');
      });
  };

  const stopVoiceConversation = () => {
    console.log('Stopping voice conversation');
    setIsConversationActive(false);
    setIsListeningConversation(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (error) {
        console.log('Stop recognition error:', error);
      }
    }
    synthRef.current.cancel();
    toast.info('Voice conversation ended');
  };

  // Manual push-to-talk for backup
  const manualTalk = () => {
    if (!isConversationActive) return;
    startConversationListening();
  };

  return (
    <div className="space-y-6" data-testid="language-learning-container">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 rounded-2xl flex items-center justify-center">
          <Globe className="w-8 h-8 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">Language Learning</span>
          </h2>
          <p className="text-slate-400 text-sm">Learn with Alpha - Your AI Voice Teacher</p>
        </div>
      </div>

      {/* Language & Level Selection */}
      <Card className="bg-slate-900/50 border-slate-700/50 p-6">
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm text-slate-400 mb-2 block">Language</label>
            <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
              <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-600">
                {Object.entries(languages).map(([key, lang]) => (
                  <SelectItem key={key} value={key}>
                    {lang.flag} {lang.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm text-slate-400 mb-2 block">Level</label>
            <Select value={selectedLevel} onValueChange={setSelectedLevel}>
              <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-600">
                <SelectItem value="beginner">🌱 Beginner</SelectItem>
                <SelectItem value="intermediate">🌿 Intermediate</SelectItem>
                <SelectItem value="advanced">🌳 Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end">
            <div className="text-center w-full">
              <p className="text-xs text-slate-400 mb-1">Learning</p>
              <p className="text-2xl font-bold text-emerald-400">
                {languages[selectedLanguage].flag} {languages[selectedLanguage].name}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Main Learning Tabs */}
      <Tabs defaultValue="lessons" className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
          <TabsTrigger value="lessons" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950">
            <BookOpen className="w-4 h-4 mr-2" />
            Lessons
          </TabsTrigger>
          <TabsTrigger value="practice" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950">
            <Mic className="w-4 h-4 mr-2" />
            Practice
          </TabsTrigger>
          <TabsTrigger value="conversation" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-teal-500 data-[state=active]:text-slate-950">
            <MessageCircle className="w-4 h-4 mr-2" />
            Conversation
          </TabsTrigger>
        </TabsList>

        {/* Lessons Tab */}
        <TabsContent value="lessons" className="space-y-4">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Get a Lesson from Alpha</h3>
            
            <div className="grid md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Lesson Type</label>
                <Select value={lessonType} onValueChange={setLessonType}>
                  <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="vocabulary">📚 Vocabulary</SelectItem>
                    <SelectItem value="grammar">📝 Grammar</SelectItem>
                    <SelectItem value="pronunciation">🗣️ Pronunciation</SelectItem>
                    <SelectItem value="conversation">💬 Conversation</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm text-slate-400 mb-2 block">Topic (Optional)</label>
                <Input
                  placeholder="e.g., food, travel, greetings..."
                  value={lessonTopic}
                  onChange={(e) => setLessonTopic(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                />
              </div>
            </div>

            <Button
              onClick={handleGetLesson}
              disabled={lessonLoading}
              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 border-0 w-full py-6"
            >
              {lessonLoading ? (
                <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Loading Lesson...</>
              ) : (
                <><Play className="w-5 h-5 mr-2" /> Start Lesson with Alpha</>
              )}
            </Button>

            {currentLesson && (
              <div className="mt-6 bg-slate-950/50 rounded-lg p-4 border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-emerald-400">Alpha's Lesson:</h4>
                  <Button
                    onClick={() => speakText(currentLesson, selectedLanguage)}
                    size="sm"
                    variant="outline"
                    className="border-emerald-500/30 hover:border-emerald-500 text-emerald-400"
                  >
                    <Volume2 className="w-4 h-4 mr-1" />
                    Replay
                  </Button>
                </div>
                <div className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">
                  {currentLesson}
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Practice Tab */}
        <TabsContent value="practice" className="space-y-4">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Practice with Alpha</h3>
            <p className="text-slate-400 text-sm mb-6">
              Enter a phrase, hear Alpha repeat it multiple times, then try it yourself!
            </p>

            {/* Repeat Settings */}
            <Card className="bg-slate-800/50 border-slate-600/50 p-4 mb-6">
              <h4 className="text-sm font-semibold text-emerald-400 mb-4">Repeat Settings</h4>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">
                    Repetitions: {repeatCount}x
                  </label>
                  <Slider
                    value={[repeatCount]}
                    onValueChange={(val) => setRepeatCount(val[0])}
                    min={1}
                    max={10}
                    step={1}
                    className="bg-slate-700"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">
                    Pause Between: {repeatDelay}s
                  </label>
                  <Slider
                    value={[repeatDelay]}
                    onValueChange={(val) => setRepeatDelay(val[0])}
                    min={0.5}
                    max={3}
                    step={0.5}
                    className="bg-slate-700"
                  />
                </div>
              </div>
            </Card>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Phrase to Practice</label>
                <Input
                  placeholder={`Enter a phrase in ${languages[selectedLanguage].name}...`}
                  value={practicePhrase}
                  onChange={(e) => setPracticePhrase(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  data-testid="practice-phrase-input"
                />
              </div>

              {/* Alpha Speaking Status */}
              {isSpeaking && (
                <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-5 h-5 text-emerald-400 animate-pulse" />
                      <p className="text-sm font-semibold text-emerald-400">
                        Alpha is teaching... (Repetition {currentRepeat} of {repeatCount})
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {!isPaused ? (
                        <Button
                          onClick={pauseSpeaking}
                          size="sm"
                          variant="outline"
                          className="border-yellow-500/50 hover:border-yellow-500 text-yellow-400"
                          data-testid="pause-btn"
                        >
                          <Pause className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button
                          onClick={resumeSpeaking}
                          size="sm"
                          variant="outline"
                          className="border-emerald-500/50 hover:border-emerald-500 text-emerald-400"
                          data-testid="resume-btn"
                        >
                          <Play className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        onClick={stopSpeaking}
                        size="sm"
                        variant="outline"
                        className="border-red-500/50 hover:border-red-500 text-red-400"
                        data-testid="stop-btn"
                      >
                        Stop
                      </Button>
                    </div>
                  </div>
                  <div className="w-full bg-slate-700 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-emerald-500 to-teal-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(currentRepeat / repeatCount) * 100}%` }}
                    ></div>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  onClick={handlePracticePhrase}
                  disabled={practiceLoading || !practicePhrase.trim() || isSpeaking}
                  className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 border-0 flex-1"
                  data-testid="learn-phrase-btn"
                >
                  {practiceLoading ? (
                    <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Getting Feedback...</>
                  ) : (
                    <><Target className="w-5 h-5 mr-2" /> Learn This Phrase ({repeatCount}x)</>
                  )}
                </Button>

                <Button
                  onClick={() => speakWithRepeat(practicePhrase, selectedLanguage)}
                  disabled={!practicePhrase.trim() || isSpeaking}
                  variant="outline"
                  className="border-emerald-500/30 hover:border-emerald-500 text-emerald-400"
                  data-testid="repeat-only-btn"
                >
                  <RotateCw className="w-5 h-5" />
                </Button>

                <Button
                  onClick={() => startListening(selectedLanguage)}
                  disabled={isListening || !practicePhrase.trim() || isSpeaking}
                  variant="outline"
                  className="border-emerald-500/30 hover:border-emerald-500 text-emerald-400"
                  data-testid="record-btn"
                >
                  <Mic className={`w-5 h-5 ${isListening ? 'animate-pulse' : ''}`} />
                </Button>
              </div>

              {userTranscript && (
                <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-lg p-3">
                  <p className="text-xs text-emerald-400 mb-1">Your pronunciation:</p>
                  <p className="text-slate-100 text-sm">{userTranscript}</p>
                  <Button
                    onClick={handlePracticePhrase}
                    disabled={practiceLoading}
                    size="sm"
                    className="mt-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950"
                  >
                    Get Alpha's Feedback
                  </Button>
                </div>
              )}
            </div>

            {practiceFeedback && (
              <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800">
                <div className="flex items-center gap-2 mb-3">
                  <Award className="w-5 h-5 text-emerald-400" />
                  <h4 className="text-sm font-semibold text-emerald-400">Alpha's Feedback:</h4>
                </div>
                <div className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">
                  {practiceFeedback}
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Conversation Tab */}
        <TabsContent value="conversation" className="space-y-4">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Voice Conversation Practice</h3>
            <p className="text-slate-400 text-sm mb-6">
              Practice speaking {languages[selectedLanguage].name} naturally with Alpha - Just like talking to a native speaker!
            </p>

            {/* Voice Conversation Controls */}
            {!isConversationActive ? (
              <Card className="bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border-emerald-500/30 p-8 text-center mb-6">
                <div className="w-24 h-24 mx-auto mb-4 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 rounded-full flex items-center justify-center">
                  <MessageCircle className="w-12 h-12 text-emerald-400" />
                </div>
                <h4 className="text-2xl font-bold text-slate-100 mb-2">Start Voice Conversation</h4>
                <p className="text-slate-400 mb-6">
                  Click the button below and start speaking in {languages[selectedLanguage].name}. 
                  Alpha will listen and respond naturally!
                </p>
                <Button
                  onClick={startVoiceConversation}
                  className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 border-0 px-8 py-6 text-lg"
                  data-testid="start-conversation-btn"
                >
                  <Mic className="w-6 h-6 mr-2" />
                  Start Voice Conversation
                </Button>
                <p className="text-xs text-slate-500 mt-4">
                  💡 Tip: Speak clearly and wait for Alpha to respond before speaking again
                </p>
              </Card>
            ) : (
              <>
                {/* Active Conversation */}
                <Card className="bg-emerald-950/20 border-emerald-500/40 p-4 mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-4 h-4 rounded-full ${isListeningConversation ? 'bg-emerald-400 animate-pulse' : conversationLoading ? 'bg-yellow-400 animate-pulse' : 'bg-slate-600'}`}></div>
                      <div>
                        <p className="text-sm font-semibold text-emerald-400">
                          {isListeningConversation ? '🎤 Listening to you...' : 
                           conversationLoading ? '💬 Alpha is responding...' : 
                           '✅ Ready - Speak now!'}
                        </p>
                        <p className="text-xs text-slate-400">Conversation in {languages[selectedLanguage].name}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={manualTalk}
                        disabled={isListeningConversation || conversationLoading}
                        size="sm"
                        className="bg-emerald-500 hover:bg-emerald-600 text-slate-950"
                        data-testid="push-to-talk-btn"
                      >
                        <Mic className="w-4 h-4 mr-1" />
                        Talk
                      </Button>
                      <Button
                        onClick={stopVoiceConversation}
                        size="sm"
                        variant="outline"
                        className="border-red-500/50 hover:border-red-500 text-red-400"
                        data-testid="stop-conversation-btn"
                      >
                        Stop
                      </Button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400 bg-slate-900/50 rounded p-2">
                    💡 <strong>Tip:</strong> If auto-listening doesn't work, use the "Talk" button to speak manually
                  </div>
                </Card>

                {/* Conversation History */}
                <div className="h-96 overflow-y-auto space-y-4 p-4 bg-slate-950/50 rounded-lg border border-slate-800 mb-6">
                  {conversationMessages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <Mic className="w-16 h-16 mx-auto mb-4 text-emerald-400 animate-pulse" />
                        <p>Waiting for you to speak...</p>
                      </div>
                    </div>
                  ) : (
                    conversationMessages.map((msg, idx) => (
                      <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                        <div className={`max-w-[80%] rounded-lg p-4 ${
                          msg.role === 'user'
                            ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-slate-950'
                            : 'bg-slate-800 text-slate-100 border border-slate-700'
                        }`}>
                          <div className="flex items-center gap-2 mb-1">
                            {msg.role === 'user' ? (
                              <Mic className="w-3 h-3" />
                            ) : (
                              <Volume2 className="w-3 h-3" />
                            )}
                            <p className="text-xs opacity-70">{msg.role === 'user' ? 'You' : 'Alpha'}</p>
                          </div>
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    ))
                  )}
                  {conversationLoading && (
                    <div className="flex justify-start">
                      <div className="bg-slate-800 text-slate-100 border border-slate-700 rounded-lg p-4 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm">Alpha is thinking...</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Instructions */}
                <Card className="bg-gradient-to-br from-emerald-500/5 to-teal-500/5 border-emerald-500/20 p-4">
                  <p className="text-sm text-slate-300">
                    <strong className="text-emerald-400">How it works:</strong> Speak naturally in {languages[selectedLanguage].name}. 
                    Alpha will listen, understand, and respond. The conversation continues automatically - just wait for Alpha to finish speaking, then talk again!
                  </p>
                </Card>
              </>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default LanguageLearning;