import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { MessageSquare, Image, Code, Mic, Sparkles, Zap, Shield, Globe } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card } from '../components/ui/card';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;
const EMERGENT_AUTH_URL = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(window.location.origin + '/dashboard')}`;

const LandingPage = ({ setUser }) => {
  const [showAuth, setShowAuth] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ email: '', password: '', name: '' });
  const [loading, setLoading] = useState(false);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const response = await axios.post(`${API}${endpoint}`, formData);
      
      if (response.data.success) {
        setUser(response.data.user);
        toast.success(`Welcome, ${response.data.user.name}!`);
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = EMERGENT_AUTH_URL;
  };

  const handleGuestMode = () => {
    // Set a guest user
    const guestUser = {
      id: 'guest-' + Date.now(),
      name: 'Guest User',
      email: 'guest@tribe.ai',
      isGuest: true
    };
    setUser(guestUser);
    toast.success('Welcome, Guest! Exploring Tribe AI...');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-teal-500/5 rounded-full blur-3xl animate-float" style={{ animationDelay: '4s' }}></div>
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-slate-800/50 backdrop-blur-sm">
        <nav className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-teal-500 rounded-lg flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-slate-950" />
            </div>
            <span className="text-2xl font-bold" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="bg-gradient-to-r from-cyan-400 via-teal-400 to-cyan-500 bg-clip-text text-transparent">Tribe</span>
              <span className="text-slate-200">AI</span>
            </span>
          </div>
          <Button 
            onClick={() => setShowAuth(true)}
            className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 font-semibold px-6 border-0"
            data-testid="get-started-btn"
          >
            Get Started
          </Button>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-24 pb-32">
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-6xl md:text-7xl font-black mb-6 leading-tight" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-cyan-300 via-teal-300 to-cyan-400 bg-clip-text text-transparent animate-gradient">
              The Future of AI
            </span>
            <br />
            <span className="text-slate-100">In Your Hands</span>
          </h1>
          <p className="text-xl text-slate-400 mb-12 max-w-2xl mx-auto font-light leading-relaxed">
            Harness the power of multiple AI models in one unified platform. 
            Chat, create, code, and innovate with GPT-5, Claude, and Gemini.
          </p>
          <div className="flex gap-4 justify-center">
            <Button 
              onClick={() => setShowAuth(true)}
              size="lg"
              className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 font-bold px-8 py-6 text-lg border-0 shadow-lg shadow-cyan-500/20"
              data-testid="hero-cta-btn"
            >
              <Zap className="w-5 h-5 mr-2" />
              Start Creating Now
            </Button>
            <Button 
              onClick={handleGuestMode}
              size="lg"
              variant="outline"
              className="border-2 border-cyan-500/30 hover:border-cyan-500 text-cyan-400 hover:text-cyan-300 bg-slate-900/50 hover:bg-slate-900 px-8 py-6 text-lg"
              data-testid="guest-mode-btn"
            >
              Continue as Guest
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pb-32">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-4" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="text-slate-100">Powerful</span>{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent">AI Tools</span>
          </h2>
          <p className="text-slate-400 text-lg">Everything you need to create, code, and communicate with AI</p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* AI Chat */}
          <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border-slate-700/50 p-6 hover:border-cyan-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-cyan-500/10 group" data-testid="feature-chat">
            <div className="w-14 h-14 bg-gradient-to-br from-cyan-500/20 to-teal-500/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <MessageSquare className="w-7 h-7 text-cyan-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">AI Chat</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Converse with GPT-5, Claude, and Gemini. Switch models on the fly for the perfect response.
            </p>
          </Card>

          {/* Image Generator */}
          <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border-slate-700/50 p-6 hover:border-teal-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-teal-500/10 group" data-testid="feature-image">
            <div className="w-14 h-14 bg-gradient-to-br from-teal-500/20 to-cyan-500/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Image className="w-7 h-7 text-teal-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">Image Generation</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Create stunning visuals with OpenAI's latest gpt-image-1 model. Turn ideas into art.
            </p>
          </Card>

          {/* Code Assistant */}
          <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border-slate-700/50 p-6 hover:border-cyan-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-cyan-500/10 group" data-testid="feature-code">
            <div className="w-14 h-14 bg-gradient-to-br from-cyan-500/20 to-teal-500/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Code className="w-7 h-7 text-cyan-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">Code Assistant</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Get expert coding help from GPT-5. Debug, refactor, and build faster than ever.
            </p>
          </Card>

          {/* Voice Assistant */}
          <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border-slate-700/50 p-6 hover:border-teal-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-teal-500/10 group relative" data-testid="feature-voice">
            <div className="absolute top-4 right-4 bg-slate-700/50 text-xs px-2 py-1 rounded text-slate-400">Coming Soon</div>
            <div className="w-14 h-14 bg-gradient-to-br from-teal-500/20 to-cyan-500/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Mic className="w-7 h-7 text-teal-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">Voice Assistant</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Talk to AI naturally. Voice transcription and synthesis powered by OpenAI.
            </p>
          </Card>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pb-32">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-cyan-500/20 to-teal-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-cyan-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">Secure & Private</h3>
            <p className="text-slate-400">Your data is encrypted and protected. We never sell your information.</p>
          </div>
          <div className="text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-teal-500/20 to-cyan-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Zap className="w-8 h-8 text-teal-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">Lightning Fast</h3>
            <p className="text-slate-400">Optimized infrastructure for instant responses. No more waiting.</p>
          </div>
          <div className="text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-cyan-500/20 to-teal-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Globe className="w-8 h-8 text-cyan-400" />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-100">Multi-Model Access</h3>
            <p className="text-slate-400">Choose from the best AI models. GPT-5, Claude, Gemini - all in one place.</p>
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 pb-24">
        <div className="bg-gradient-to-br from-cyan-500/10 to-teal-500/10 backdrop-blur-sm border border-cyan-500/20 rounded-3xl p-12 text-center">
          <h2 className="text-4xl font-bold mb-4" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="text-slate-100">Ready to</span>{' '}
            <span className="bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent">Transform</span>{' '}
            <span className="text-slate-100">Your Work?</span>
          </h2>
          <p className="text-slate-400 text-lg mb-8">Join thousands of users already creating with AI</p>
          <Button 
            onClick={() => setShowAuth(true)}
            size="lg"
            className="bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 font-bold px-10 py-6 text-lg border-0 shadow-xl shadow-cyan-500/20"
            data-testid="footer-cta-btn"
          >
            Get Started Free
          </Button>
        </div>
      </section>

      {/* Auth Modal */}
      {showAuth && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" data-testid="auth-modal">
          <Card className="bg-slate-900 border-slate-700 max-w-md w-full p-8 relative">
            <button 
              onClick={() => setShowAuth(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-200"
              data-testid="close-auth-modal"
            >
              ✕
            </button>
            
            <h2 className="text-3xl font-bold mb-2 text-center" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent">
                {isLogin ? 'Welcome Back' : 'Get Started'}
              </span>
            </h2>
            <p className="text-slate-400 text-center mb-6">Sign in to access your AI platform</p>

            {/* Google OAuth */}
            <Button 
              onClick={handleGoogleLogin}
              className="w-full mb-6 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 py-6"
              data-testid="google-login-btn"
            >
              <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </Button>

            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-700"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-slate-900 text-slate-400">Or continue with email</span>
              </div>
            </div>

            {/* Email/Password Form */}
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <Input 
                    type="text"
                    placeholder="Name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400"
                    data-testid="name-input"
                  />
                </div>
              )}
              <div>
                <Input 
                  type="email"
                  placeholder="Email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400"
                  data-testid="email-input"
                />
              </div>
              <div>
                <Input 
                  type="password"
                  placeholder="Password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  className="bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-400"
                  data-testid="password-input"
                />
              </div>
              <Button 
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-slate-950 font-semibold border-0 py-6"
                data-testid="submit-auth-btn"
              >
                {loading ? 'Processing...' : (isLogin ? 'Sign In' : 'Create Account')}
              </Button>
            </form>

            <div className="mt-6 text-center space-y-3">
              <button 
                onClick={() => setIsLogin(!isLogin)}
                className="text-cyan-400 hover:text-cyan-300 text-sm block w-full"
                data-testid="toggle-auth-mode"
              >
                {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
              </button>
              
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-700"></div>
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-slate-900 text-slate-500">or</span>
                </div>
              </div>

              <Button
                onClick={handleGuestMode}
                variant="outline"
                className="w-full border-slate-600 text-slate-300 hover:text-slate-100 hover:bg-slate-800"
                data-testid="guest-mode-modal-btn"
              >
                Continue as Guest (No Login Required)
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default LandingPage;