import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Brain, AlertCircle, Target, Scale, Loader2, Send } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Textarea } from './ui/textarea';
import { Input } from './ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

axios.defaults.withCredentials = true;

const CriticalThinking = () => {
  // Analysis state
  const [analysisTopic, setAnalysisTopic] = useState('');
  const [analysisContext, setAnalysisContext] = useState('');
  const [analysisResult, setAnalysisResult] = useState('');
  const [analysisLoading, setAnalysisLoading] = useState(false);

  // Problem solver state
  const [problem, setProblem] = useState('');
  const [problemBackground, setProblemBackground] = useState('');
  const [problemResult, setProblemResult] = useState('');
  const [problemLoading, setProblemLoading] = useState(false);

  // Decision helper state
  const [decision, setDecision] = useState('');
  const [decisionOptions, setDecisionOptions] = useState('');
  const [decisionContext, setDecisionContext] = useState('');
  const [decisionResult, setDecisionResult] = useState('');
  const [decisionLoading, setDecisionLoading] = useState(false);

  // Debate mode state
  const [statement, setStatement] = useState('');
  const [debatePosition, setDebatePosition] = useState('against');
  const [debateResult, setDebateResult] = useState('');
  const [debateLoading, setDebateLoading] = useState(false);

  // Handle Critical Analysis
  const handleAnalyze = async () => {
    if (!analysisTopic.trim()) {
      toast.error('Please enter a topic to analyze');
      return;
    }

    setAnalysisLoading(true);
    try {
      const response = await axios.post(`${API}/critical-thinking/analyze`, {
        topic: analysisTopic,
        context: analysisContext
      });

      setAnalysisResult(response.data.analysis);
      toast.success('Analysis complete!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Analysis failed');
    } finally {
      setAnalysisLoading(false);
    }
  };

  // Handle Problem Solving
  const handleProblemSolve = async () => {
    if (!problem.trim()) {
      toast.error('Please describe your problem');
      return;
    }

    setProblemLoading(true);
    try {
      const response = await axios.post(`${API}/critical-thinking/problem-solve`, {
        problem: problem,
        background: problemBackground
      });

      setProblemResult(response.data.analysis);
      toast.success('Problem analysis complete!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Problem analysis failed');
    } finally {
      setProblemLoading(false);
    }
  };

  // Handle Decision Analysis
  const handleDecisionAnalysis = async () => {
    if (!decision.trim()) {
      toast.error('Please describe your decision');
      return;
    }

    setDecisionLoading(true);
    try {
      const optionsArray = decisionOptions.split(',').map(opt => opt.trim()).filter(opt => opt);
      
      const response = await axios.post(`${API}/critical-thinking/decision`, {
        decision: decision,
        options: optionsArray,
        context: decisionContext
      });

      setDecisionResult(response.data.analysis);
      toast.success('Decision analysis complete!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Decision analysis failed');
    } finally {
      setDecisionLoading(false);
    }
  };

  // Handle Debate Mode
  const handleDebate = async () => {
    if (!statement.trim()) {
      toast.error('Please enter a statement to debate');
      return;
    }

    setDebateLoading(true);
    try {
      const response = await axios.post(`${API}/critical-thinking/debate`, {
        statement: statement,
        position: debatePosition
      });

      setDebateResult(response.data.arguments);
      toast.success(`${debatePosition === 'against' ? 'Counter-arguments' : 'Supporting arguments'} generated!`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Debate generation failed');
    } finally {
      setDebateLoading(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="critical-thinking-container">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-gradient-to-br from-purple-500/20 to-indigo-500/20 rounded-xl flex items-center justify-center">
          <Brain className="w-6 h-6 text-purple-400" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            Critical Thinking Suite
          </h2>
          <p className="text-slate-400 text-sm">Analyze, solve, decide, and debate with AI-powered thinking</p>
        </div>
      </div>

      <Tabs defaultValue="analyze" className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 mb-6">
          <TabsTrigger 
            value="analyze" 
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950"
            data-testid="tab-analyze"
          >
            <AlertCircle className="w-4 h-4 mr-2" />
            Analysis
          </TabsTrigger>
          <TabsTrigger 
            value="problem" 
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950"
            data-testid="tab-problem"
          >
            <Target className="w-4 h-4 mr-2" />
            Problem Solver
          </TabsTrigger>
          <TabsTrigger 
            value="decision" 
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950"
            data-testid="tab-decision"
          >
            <Scale className="w-4 h-4 mr-2" />
            Decision Helper
          </TabsTrigger>
          <TabsTrigger 
            value="debate" 
            className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950"
            data-testid="tab-debate"
          >
            <Brain className="w-4 h-4 mr-2" />
            Debate Mode
          </TabsTrigger>
        </TabsList>

        {/* Critical Analysis Tab */}
        <TabsContent value="analyze" data-testid="analyze-panel">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Critical Thinking Analysis</h3>
            <p className="text-slate-400 text-sm mb-6">
              Identifies assumptions, biases, logical fallacies, and provides multiple perspectives
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Topic or Statement</label>
                <Input
                  placeholder="Enter the topic you want to analyze..."
                  value={analysisTopic}
                  onChange={(e) => setAnalysisTopic(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  data-testid="analysis-topic-input"
                />
              </div>

              <div>
                <label className="text-sm text-slate-400 mb-2 block">Context (Optional)</label>
                <Textarea
                  placeholder="Provide additional context..."
                  value={analysisContext}
                  onChange={(e) => setAnalysisContext(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={3}
                  data-testid="analysis-context-input"
                />
              </div>

              <Button
                onClick={handleAnalyze}
                disabled={analysisLoading || !analysisTopic.trim()}
                className="bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-slate-950 border-0 w-full py-6"
                data-testid="analyze-btn"
              >
                {analysisLoading ? (
                  <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Analyzing...</>
                ) : (
                  <><Send className="w-5 h-5 mr-2" /> Analyze</>
                )}
              </Button>
            </div>

            {analysisResult && (
              <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800" data-testid="analysis-result">
                <h4 className="text-sm font-semibold text-purple-400 mb-3">Analysis Results:</h4>
                <div className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">
                  {analysisResult}
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Problem Solver Tab */}
        <TabsContent value="problem" data-testid="problem-panel">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Problem Solver</h3>
            <p className="text-slate-400 text-sm mb-6">
              Systematic breakdown: root causes, solutions, and actionable recommendations
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Problem Description</label>
                <Textarea
                  placeholder="Describe the problem you're facing..."
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={4}
                  data-testid="problem-input"
                />
              </div>

              <div>
                <label className="text-sm text-slate-400 mb-2 block">Background (Optional)</label>
                <Textarea
                  placeholder="Additional background information..."
                  value={problemBackground}
                  onChange={(e) => setProblemBackground(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={3}
                  data-testid="problem-background-input"
                />
              </div>

              <Button
                onClick={handleProblemSolve}
                disabled={problemLoading || !problem.trim()}
                className="bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-slate-950 border-0 w-full py-6"
                data-testid="solve-problem-btn"
              >
                {problemLoading ? (
                  <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Analyzing...</>
                ) : (
                  <><Target className="w-5 h-5 mr-2" /> Solve Problem</>
                )}
              </Button>
            </div>

            {problemResult && (
              <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800" data-testid="problem-result">
                <h4 className="text-sm font-semibold text-purple-400 mb-3">Problem Analysis:</h4>
                <div className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">
                  {problemResult}
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Decision Helper Tab */}
        <TabsContent value="decision" data-testid="decision-panel">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Decision Helper</h3>
            <p className="text-slate-400 text-sm mb-6">
              Comprehensive analysis with pros, cons, risks, and recommendations
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Decision to Make</label>
                <Input
                  placeholder="What decision are you trying to make?"
                  value={decision}
                  onChange={(e) => setDecision(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  data-testid="decision-input"
                />
              </div>

              <div>
                <label className="text-sm text-slate-400 mb-2 block">Options (comma separated)</label>
                <Input
                  placeholder="Option 1, Option 2, Option 3..."
                  value={decisionOptions}
                  onChange={(e) => setDecisionOptions(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  data-testid="decision-options-input"
                />
              </div>

              <div>
                <label className="text-sm text-slate-400 mb-2 block">Context (Optional)</label>
                <Textarea
                  placeholder="Additional context about your situation..."
                  value={decisionContext}
                  onChange={(e) => setDecisionContext(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={3}
                  data-testid="decision-context-input"
                />
              </div>

              <Button
                onClick={handleDecisionAnalysis}
                disabled={decisionLoading || !decision.trim()}
                className="bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-slate-950 border-0 w-full py-6"
                data-testid="analyze-decision-btn"
              >
                {decisionLoading ? (
                  <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Analyzing...</>
                ) : (
                  <><Scale className="w-5 h-5 mr-2" /> Analyze Decision</>
                )}
              </Button>
            </div>

            {decisionResult && (
              <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800" data-testid="decision-result">
                <h4 className="text-sm font-semibold text-purple-400 mb-3">Decision Analysis:</h4>
                <div className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">
                  {decisionResult}
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Debate Mode Tab */}
        <TabsContent value="debate" data-testid="debate-panel">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Debate Mode (Devil's Advocate)</h3>
            <p className="text-slate-400 text-sm mb-6">
              Challenges your position with strong counter-arguments or supporting evidence
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Statement or Position</label>
                <Textarea
                  placeholder="Enter a statement you want to debate..."
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={4}
                  data-testid="debate-statement-input"
                />
              </div>

              <div>
                <label className="text-sm text-slate-400 mb-2 block">AI Position</label>
                <Select value={debatePosition} onValueChange={setDebatePosition}>
                  <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="against">Argue AGAINST (Devil's Advocate)</SelectItem>
                    <SelectItem value="for">Argue FOR (Supporting)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={handleDebate}
                disabled={debateLoading || !statement.trim()}
                className="bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-slate-950 border-0 w-full py-6"
                data-testid="debate-btn"
              >
                {debateLoading ? (
                  <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Generating Arguments...</>
                ) : (
                  <><Brain className="w-5 h-5 mr-2" /> Generate Arguments</>
                )}
              </Button>
            </div>

            {debateResult && (
              <div className="bg-slate-950/50 rounded-lg p-4 border border-slate-800" data-testid="debate-result">
                <h4 className="text-sm font-semibold text-purple-400 mb-3">
                  {debatePosition === 'against' ? 'Counter-Arguments:' : 'Supporting Arguments:'}
                </h4>
                <div className="text-slate-300 whitespace-pre-wrap text-sm leading-relaxed">
                  {debateResult}
                </div>
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default CriticalThinking;