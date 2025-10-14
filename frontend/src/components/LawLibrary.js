import { useState } from 'react';
import { toast } from 'sonner';
import { Scale, FileText, Download, Search, BookOpen, Loader2, MessageSquare } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const LawLibrary = () => {
  const [selectedCategory, setSelectedCategory] = useState('family');
  const [selectedForm, setSelectedForm] = useState(null);
  const [formData, setFormData] = useState({});
  const [aiAssistMode, setAiAssistMode] = useState(false);
  const [aiConversation, setAiConversation] = useState([]);
  const [aiInput, setAiInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [legalInfo, setLegalInfo] = useState(null);

  // Legal categories
  const legalCategories = [
    { id: 'family', name: 'Family Law', icon: '👨‍👩‍👧‍👦' },
    { id: 'criminal', name: 'Criminal Law', icon: '⚖️' },
    { id: 'business', name: 'Business Law', icon: '💼' },
    { id: 'tenant', name: 'Landlord-Tenant', icon: '🏠' },
    { id: 'immigration', name: 'Immigration', icon: '🌍' },
    { id: 'employment', name: 'Employment Law', icon: '💼' },
    { id: 'estate', name: 'Estate Planning', icon: '📜' },
    { id: 'consumer', name: 'Consumer Rights', icon: '🛒' },
  ];

  // Legal forms database
  const legalForms = {
    family: [
      { id: 'divorce', name: 'Divorce Petition', jurisdiction: 'US - All States', fields: ['fullName', 'spouseName', 'marriageDate', 'grounds', 'children'] },
      { id: 'custody', name: 'Child Custody Agreement', jurisdiction: 'US - All States', fields: ['parentName', 'childName', 'custodyType', 'visitation'] },
      { id: 'support', name: 'Child Support Form', jurisdiction: 'US Federal', fields: ['parentName', 'childName', 'income', 'expenses'] },
    ],
    criminal: [
      { id: 'expungement', name: 'Record Expungement Petition', jurisdiction: 'US - State Specific', fields: ['fullName', 'caseNumber', 'convictionDate', 'offense'] },
      { id: 'bail', name: 'Bail Reduction Request', jurisdiction: 'US - All States', fields: ['defendantName', 'caseNumber', 'currentBail', 'reason'] },
    ],
    business: [
      { id: 'llc', name: 'LLC Formation Documents', jurisdiction: 'US - State Specific', fields: ['businessName', 'ownerName', 'address', 'purpose'] },
      { id: 'contract', name: 'Business Contract Template', jurisdiction: 'International', fields: ['party1', 'party2', 'terms', 'duration'] },
      { id: 'nda', name: 'Non-Disclosure Agreement', jurisdiction: 'International', fields: ['disclosingParty', 'receivingParty', 'confidentialInfo'] },
    ],
    tenant: [
      { id: 'complaint', name: 'Tenant Complaint Form', jurisdiction: 'US - All States', fields: ['tenantName', 'landlordName', 'propertyAddress', 'issue'] },
      { id: 'lease', name: 'Residential Lease Agreement', jurisdiction: 'US - State Specific', fields: ['landlordName', 'tenantName', 'propertyAddress', 'rent', 'term'] },
      { id: 'eviction', name: 'Eviction Defense Response', jurisdiction: 'US - State Specific', fields: ['tenantName', 'caseNumber', 'defense'] },
    ],
    immigration: [
      { id: 'i130', name: 'I-130 Petition (Family-Based)', jurisdiction: 'US Federal', fields: ['petitionerName', 'beneficiaryName', 'relationship', 'birthDate'] },
      { id: 'i485', name: 'I-485 Adjustment of Status', jurisdiction: 'US Federal', fields: ['applicantName', 'arrivalDate', 'currentStatus'] },
      { id: 'n400', name: 'N-400 Naturalization Application', jurisdiction: 'US Federal', fields: ['applicantName', 'residenceDate', 'travelHistory'] },
    ],
    employment: [
      { id: 'complaint', name: 'EEOC Discrimination Complaint', jurisdiction: 'US Federal', fields: ['employeeName', 'employerName', 'discriminationType', 'incident'] },
      { id: 'agreement', name: 'Employment Agreement', jurisdiction: 'US - All States', fields: ['employeeName', 'employerName', 'position', 'salary', 'startDate'] },
    ],
    estate: [
      { id: 'will', name: 'Last Will and Testament', jurisdiction: 'US - State Specific', fields: ['testatorName', 'executorName', 'beneficiaries', 'assets'] },
      { id: 'poa', name: 'Power of Attorney', jurisdiction: 'US - All States', fields: ['principalName', 'agentName', 'powers', 'duration'] },
      { id: 'living-will', name: 'Living Will / Advance Directive', jurisdiction: 'US - All States', fields: ['principalName', 'healthcareAgent', 'wishes'] },
    ],
    consumer: [
      { id: 'small-claims', name: 'Small Claims Court Filing', jurisdiction: 'US - State Specific', fields: ['plaintiffName', 'defendantName', 'claimAmount', 'description'] },
      { id: 'debt-validation', name: 'Debt Validation Letter', jurisdiction: 'US Federal', fields: ['debtorName', 'creditorName', 'accountNumber', 'amount'] },
    ],
  };

  // Search legal information
  const searchLegalInfo = async () => {
    if (!searchQuery.trim()) {
      toast.error('Please enter a search query');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/law/search`, {
        query: searchQuery,
        category: selectedCategory
      });
      setLegalInfo(response.data);
      toast.success('Legal information retrieved');
    } catch (error) {
      toast.error('Failed to search legal information');
    } finally {
      setLoading(false);
    }
  };

  // Start AI-guided form filling
  const startAiAssist = (form) => {
    setSelectedForm(form);
    setAiAssistMode(true);
    setAiConversation([{
      role: 'assistant',
      content: `Hello! I'll help you fill out the ${form.name}. Let me ask you some questions to gather the necessary information. What is your full legal name?`
    }]);
    setFormData({});
  };

  // Send message to AI assistant
  const sendAiMessage = async () => {
    if (!aiInput.trim()) return;

    const userMessage = aiInput;
    setAiInput('');
    setAiConversation(prev => [...prev, { role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const response = await axios.post(`${API}/law/assist`, {
        form_type: selectedForm.id,
        conversation: [...aiConversation, { role: 'user', content: userMessage }],
        current_data: formData
      });

      setAiConversation(prev => [...prev, { role: 'assistant', content: response.data.message }]);
      
      if (response.data.completed) {
        setFormData(response.data.form_data);
        setAiAssistMode(false);
        toast.success('Form information collected! Review and download below.');
      }
    } catch (error) {
      toast.error('AI assist failed');
    } finally {
      setLoading(false);
    }
  };

  // Download filled form as PDF
  const downloadForm = async () => {
    if (!selectedForm || Object.keys(formData).length === 0) {
      toast.error('Please fill out the form first');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/law/download`, {
        form_type: selectedForm.id,
        form_data: formData,
        jurisdiction: selectedForm.jurisdiction
      }, {
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${selectedForm.name.replace(/\s+/g, '_')}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      toast.success('Form downloaded successfully!');
    } catch (error) {
      toast.error('Failed to download form');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 bg-gradient-to-br from-blue-500/20 to-indigo-500/20 rounded-2xl flex items-center justify-center">
          <Scale className="w-8 h-8 text-blue-400" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">Law</span>{' '}
            <span className="text-slate-200">Library</span>
          </h2>
          <p className="text-slate-400 text-sm">Free legal resources, forms, and AI-powered assistance</p>
        </div>
      </div>

      <Tabs value={aiAssistMode ? 'assist' : 'browse'} className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
          <TabsTrigger value="browse" onClick={() => setAiAssistMode(false)} className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950">
            <BookOpen className="w-4 h-4 mr-2" />
            Browse Resources
          </TabsTrigger>
          <TabsTrigger value="assist" disabled={!aiAssistMode} className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-indigo-500 data-[state=active]:text-slate-950">
            <MessageSquare className="w-4 h-4 mr-2" />
            AI Form Assistant
          </TabsTrigger>
        </TabsList>

        {/* Browse Resources Tab */}
        <TabsContent value="browse" className="space-y-6">
          {/* Search Legal Information */}
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4 flex items-center gap-2">
              <Search className="w-5 h-5 text-blue-400" />
              Search Legal Information
            </h3>
            <div className="flex gap-3 mb-4">
              <Input
                placeholder="Search legal topics, rights, procedures..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchLegalInfo()}
                className="bg-slate-800 border-slate-600 text-slate-100"
              />
              <Button
                onClick={searchLegalInfo}
                disabled={loading}
                className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
              </Button>
            </div>
            {legalInfo && (
              <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
                <p className="text-slate-300 whitespace-pre-wrap">{legalInfo.information}</p>
                {legalInfo.resources && (
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold text-slate-200 mb-2">Official Resources:</h4>
                    {legalInfo.resources.map((resource, idx) => (
                      <a key={idx} href={resource.url} target="_blank" rel="noopener noreferrer" className="block text-blue-400 hover:text-blue-300 text-sm mb-1">
                        → {resource.name}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Legal Categories */}
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">Legal Categories</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {legalCategories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    selectedCategory === category.id
                      ? 'border-blue-500 bg-blue-500/20'
                      : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                  }`}
                >
                  <div className="text-3xl mb-2">{category.icon}</div>
                  <div className="text-sm font-semibold text-slate-200">{category.name}</div>
                </button>
              ))}
            </div>
          </Card>

          {/* Available Forms */}
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-400" />
              Available Forms - {legalCategories.find(c => c.id === selectedCategory)?.name}
            </h3>
            <div className="space-y-3">
              {legalForms[selectedCategory]?.map((form) => (
                <Card key={form.id} className="bg-slate-800/50 border-slate-700/50 p-4 hover:border-blue-500/50 transition-all">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-semibold text-slate-100 mb-1">{form.name}</h4>
                      <p className="text-xs text-slate-400 mb-2">Jurisdiction: {form.jurisdiction}</p>
                      <p className="text-xs text-slate-500">Fields: {form.fields.length} required</p>
                    </div>
                    <Button
                      onClick={() => startAiAssist(form)}
                      className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white"
                    >
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Fill with AI
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </Card>

          {/* Official Resources */}
          <Card className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border-blue-500/20 p-6">
            <h3 className="text-lg font-bold text-slate-100 mb-3">📚 Official Legal Resources</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <a href="https://www.uscourts.gov" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">→ U.S. Courts Official Site</a>
              <a href="https://www.justice.gov" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">→ U.S. Department of Justice</a>
              <a href="https://www.uscis.gov" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">→ U.S. Citizenship & Immigration</a>
              <a href="https://www.eeoc.gov" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">→ Equal Employment Opportunity</a>
              <a href="https://www.consumer.ftc.gov" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">→ Consumer Protection (FTC)</a>
              <a href="https://www.lsc.gov" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300">→ Legal Services Corporation</a>
            </div>
          </Card>
        </TabsContent>

        {/* AI Form Assistant Tab */}
        <TabsContent value="assist" className="space-y-6">
          {selectedForm && (
            <>
              <Card className="bg-slate-900/50 border-slate-700/50 p-6">
                <h3 className="text-xl font-bold text-slate-100 mb-2">{selectedForm.name}</h3>
                <p className="text-sm text-slate-400 mb-4">Jurisdiction: {selectedForm.jurisdiction}</p>

                {/* AI Conversation */}
                <div className="h-96 overflow-y-auto mb-4 space-y-3 p-4 bg-slate-950/50 rounded-lg border border-slate-800">
                  {aiConversation.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-lg p-3 ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                          : 'bg-slate-800 text-slate-100 border border-slate-700'
                      }`}>
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
                        <Loader2 className="w-4 h-4 animate-spin" />
                      </div>
                    </div>
                  )}
                </div>

                {/* AI Input */}
                <div className="flex gap-3">
                  <Input
                    placeholder="Type your answer..."
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendAiMessage()}
                    className="bg-slate-800 border-slate-600 text-slate-100"
                    disabled={loading}
                  />
                  <Button
                    onClick={sendAiMessage}
                    disabled={loading || !aiInput.trim()}
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white"
                  >
                    Send
                  </Button>
                </div>
              </Card>

              {/* Form Preview & Download */}
              {Object.keys(formData).length > 0 && (
                <Card className="bg-slate-900/50 border-slate-700/50 p-6">
                  <h3 className="text-xl font-bold text-slate-100 mb-4">Form Preview</h3>
                  <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4 mb-4">
                    {Object.entries(formData).map(([key, value]) => (
                      <div key={key} className="mb-2">
                        <span className="text-slate-400 text-sm capitalize">{key.replace(/_/g, ' ')}:</span>
                        <span className="text-slate-200 text-sm ml-2">{value}</span>
                      </div>
                    ))}
                  </div>
                  <Button
                    onClick={downloadForm}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
                  >
                    <Download className="w-5 h-5 mr-2" />
                    Download Filled Form (PDF)
                  </Button>
                </Card>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Disclaimer */}
      <Card className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 border-yellow-500/20 p-4">
        <p className="text-xs text-slate-300">
          <strong className="text-yellow-400">⚠️ Legal Disclaimer:</strong> This tool provides general legal information and forms for educational purposes only. 
          It does not constitute legal advice. For specific legal guidance, consult a licensed attorney in your jurisdiction. 
          Always verify forms with local court requirements before filing.
        </p>
      </Card>
    </div>
  );
};

export default LawLibrary;
