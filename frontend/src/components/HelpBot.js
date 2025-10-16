import { useState } from 'react';
import { toast } from 'sonner';
import { Bot, Send, Loader2, HelpCircle } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const HelpBot = () => {
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      content: '👋 Hi! I\'m your Tribe AI support assistant. I can help you with:\n\n• How to use features\n• Technical issues\n• Dating platform support\n• General questions\n\nWhat can I help you with today?'
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState('general');

  const quickQuestions = {
    usage: [
      'How do I use Alpha Chat?',
      'How to generate images?',
      'How does Tribe Dating work?',
      'How to upload videos to Tribe TV?'
    ],
    technical: [
      'I can\'t login',
      'App is loading slowly',
      'Features not working',
      'Error messages appearing'
    ],
    dating: [
      'How to create dating profile?',
      'How to match with someone?',
      'How to send messages?',
      'Safety tips for dating'
    ]
  };

  const sendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMsg = { role: 'user', content: inputMessage };
    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      const response = await axios.post(`${API}/help/ask`, {
        question: inputMessage,
        context: context
      });

      const botMsg = { role: 'bot', content: response.data.response };
      setMessages(prev => [...prev, botMsg]);
    } catch (error) {
      toast.error('Failed to get response');
      const errorMsg = { 
        role: 'bot', 
        content: 'I apologize, I\'m having trouble responding right now. Please try again or contact support@tribe.ai' 
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickQuestion = (question) => {
    setInputMessage(question);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-2xl flex items-center justify-center">
          <Bot className="w-8 h-8 text-blue-400" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">AI</span>{' '}
            <span className="text-slate-200">Help Bot</span>
          </h2>
          <p className="text-slate-400 text-sm">24/7 Automated Support & Troubleshooting</p>
        </div>
      </div>

      {/* Context Selector */}
      <Tabs value={context} onValueChange={setContext} className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 w-full justify-start">
          <TabsTrigger value="general" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500">
            <HelpCircle className="w-4 h-4 mr-2" />
            General
          </TabsTrigger>
          <TabsTrigger value="usage" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500">
            📚 Usage
          </TabsTrigger>
          <TabsTrigger value="technical" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500">
            🔧 Technical
          </TabsTrigger>
          <TabsTrigger value="dating" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-cyan-500">
            💑 Dating
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Chat Interface */}
      <Card className="bg-slate-900/50 border-slate-700/50 p-6">
        {/* Messages */}
        <div className="h-96 overflow-y-auto mb-4 space-y-4 p-4 bg-slate-950/50 rounded-lg border border-slate-800">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] rounded-lg p-4 ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white'
                  : 'bg-slate-800 text-slate-100'
              }`}>
                {msg.role === 'bot' && (
                  <div className="flex items-center gap-2 mb-2">
                    <Bot className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-400">AI Assistant</span>
                  </div>
                )}
                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>
          ))}
          
          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-800 rounded-lg p-4 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span className="text-sm text-slate-300">Thinking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Questions */}
        {context !== 'general' && quickQuestions[context] && (
          <div className="mb-4">
            <p className="text-xs text-slate-400 mb-2">Quick Questions:</p>
            <div className="flex flex-wrap gap-2">
              {quickQuestions[context].map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleQuickQuestion(q)}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 rounded-lg border border-slate-700 transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="flex gap-2">
          <Input
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Ask me anything..."
            className="bg-slate-800 border-slate-600 text-slate-100"
            disabled={loading}
          />
          <Button
            onClick={sendMessage}
            disabled={loading || !inputMessage.trim()}
            className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {/* Help Topics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-slate-900/50 border-slate-700/50 p-4">
          <h4 className="font-bold text-slate-100 mb-2">📚 Usage Help</h4>
          <p className="text-xs text-slate-400">Learn how to use Tribe AI features, shortcuts, and tips</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-700/50 p-4">
          <h4 className="font-bold text-slate-100 mb-2">🔧 Technical Support</h4>
          <p className="text-xs text-slate-400">Get help with errors, bugs, and technical issues</p>
        </Card>
        <Card className="bg-slate-900/50 border-slate-700/50 p-4">
          <h4 className="font-bold text-slate-100 mb-2">💑 Dating Support</h4>
          <p className="text-xs text-slate-400">Profile help, matching, messaging, and safety tips</p>
        </Card>
      </div>
    </div>
  );
};

export default HelpBot;
