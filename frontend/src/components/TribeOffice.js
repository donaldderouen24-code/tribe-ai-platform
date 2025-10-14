import { useState } from 'react';
import { toast } from 'sonner';
import { FileText, Table, Presentation, Download, Cloud, HardDrive, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import ShareButton from './ShareButton';
import { shareFile, downloadFile } from '../utils/shareUtils';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TribeOffice = () => {
  const [activeOption, setActiveOption] = useState('local');
  const [loading, setLoading] = useState(false);

  // Word Document State
  const [wordTitle, setWordTitle] = useState('');
  const [wordHeading, setWordHeading] = useState('');
  const [wordParagraphs, setWordParagraphs] = useState(['']);

  // Excel State
  const [excelFilename, setExcelFilename] = useState('');
  const [excelSheetName, setExcelSheetName] = useState('Sheet1');
  const [excelHeaders, setExcelHeaders] = useState(['Column 1', 'Column 2', 'Column 3']);
  const [excelData, setExcelData] = useState([['', '', '']]);

  // PowerPoint State
  const [pptTitle, setPptTitle] = useState('');
  const [pptSlides, setPptSlides] = useState([
    { type: 'title', title: '', content: [''] }
  ]);

  // Integration Status
  const [integrationStatus, setIntegrationStatus] = useState(null);

  // Add paragraph to Word
  const addWordParagraph = () => {
    setWordParagraphs([...wordParagraphs, '']);
  };

  // Remove paragraph from Word
  const removeWordParagraph = (index) => {
    const newParagraphs = wordParagraphs.filter((_, i) => i !== index);
    setWordParagraphs(newParagraphs);
  };

  // Update Word paragraph
  const updateWordParagraph = (index, value) => {
    const newParagraphs = [...wordParagraphs];
    newParagraphs[index] = value;
    setWordParagraphs(newParagraphs);
  };

  // Add Excel row
  const addExcelRow = () => {
    setExcelData([...excelData, Array(excelHeaders.length).fill('')]);
  };

  // Remove Excel row
  const removeExcelRow = (index) => {
    const newData = excelData.filter((_, i) => i !== index);
    setExcelData(newData);
  };

  // Update Excel cell
  const updateExcelCell = (rowIndex, colIndex, value) => {
    const newData = [...excelData];
    newData[rowIndex][colIndex] = value;
    setExcelData(newData);
  };

  // Update Excel header
  const updateExcelHeader = (index, value) => {
    const newHeaders = [...excelHeaders];
    newHeaders[index] = value;
    setExcelHeaders(newHeaders);
  };

  // Add PowerPoint slide
  const addPptSlide = () => {
    setPptSlides([...pptSlides, { type: 'bullet', title: '', content: [''] }]);
  };

  // Remove PowerPoint slide
  const removePptSlide = (index) => {
    const newSlides = pptSlides.filter((_, i) => i !== index);
    setPptSlides(newSlides);
  };

  // Update PowerPoint slide
  const updatePptSlide = (index, field, value) => {
    const newSlides = [...pptSlides];
    newSlides[index][field] = value;
    setPptSlides(newSlides);
  };

  // Update PowerPoint slide content item
  const updatePptSlideContent = (slideIndex, contentIndex, value) => {
    const newSlides = [...pptSlides];
    newSlides[slideIndex].content[contentIndex] = value;
    setPptSlides(newSlides);
  };

  // Add PowerPoint bullet
  const addPptBullet = (slideIndex) => {
    const newSlides = [...pptSlides];
    newSlides[slideIndex].content.push('');
    setPptSlides(newSlides);
  };

  // Create Word Document
  const createWordDocument = async (shouldShare = false) => {
    if (!wordTitle.trim()) {
      toast.error('Please enter a document title');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/office/word/create`,
        {
          title: wordTitle,
          heading: wordHeading || null,
          paragraphs: wordParagraphs.filter(p => p.trim())
        },
        { responseType: 'blob' }
      );

      const fileName = `${wordTitle.replace(/\s+/g, '_')}.docx`;
      const blob = new Blob([response.data]);

      if (shouldShare) {
        // Share the document
        await shareFile({
          title: wordTitle,
          text: `Check out my document created with Tribe Office!`,
          file: blob,
          fileName: fileName,
          onFallback: () => downloadFile(blob, fileName)
        });
      } else {
        // Download the document
        downloadFile(blob, fileName);
      }

      toast.success('Word document created successfully!');
    } catch (error) {
      toast.error('Failed to create Word document');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Create Excel Spreadsheet
  const createExcelSpreadsheet = async (shouldShare = false) => {
    if (!excelFilename.trim()) {
      toast.error('Please enter a filename');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/office/excel/create`,
        {
          filename: excelFilename,
          sheet_name: excelSheetName,
          headers: excelHeaders,
          data: excelData
        },
        { responseType: 'blob' }
      );

      const fileName = `${excelFilename}.xlsx`;
      const blob = new Blob([response.data]);

      if (shouldShare) {
        // Share the spreadsheet
        await shareFile({
          title: excelFilename,
          text: `Check out my spreadsheet created with Tribe Office!`,
          file: blob,
          fileName: fileName,
          onFallback: () => downloadFile(blob, fileName)
        });
      } else {
        // Download the spreadsheet
        downloadFile(blob, fileName);
      }

      toast.success('Excel spreadsheet created successfully!');
    } catch (error) {
      toast.error('Failed to create Excel spreadsheet');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Create PowerPoint Presentation
  const createPowerPointPresentation = async (shouldShare = false) => {
    if (!pptTitle.trim()) {
      toast.error('Please enter a presentation title');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/office/powerpoint/create`,
        {
          title: pptTitle,
          slides: pptSlides
        },
        { responseType: 'blob' }
      );

      const fileName = `${pptTitle.replace(/\s+/g, '_')}.pptx`;
      const blob = new Blob([response.data]);

      if (shouldShare) {
        // Share the presentation
        await shareFile({
          title: pptTitle,
          text: `Check out my presentation created with Tribe Office!`,
          file: blob,
          fileName: fileName,
          onFallback: () => downloadFile(blob, fileName)
        });
      } else {
        // Download the presentation
        downloadFile(blob, fileName);
      }

      toast.success('PowerPoint presentation created successfully!');
    } catch (error) {
      toast.error('Failed to create PowerPoint presentation');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Check integration status
  const checkIntegrationStatus = async () => {
    try {
      const response = await axios.get(`${API}/office/integrations/status`);
      setIntegrationStatus(response.data);
    } catch (error) {
      console.error('Failed to check integration status', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 bg-gradient-to-br from-orange-500/20 to-red-500/20 rounded-2xl flex items-center justify-center">
          <FileText className="w-8 h-8 text-orange-400" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-orange-400 to-red-400 bg-clip-text text-transparent">Tribe</span>{' '}
            <span className="text-slate-200">Office</span>
          </h2>
          <p className="text-slate-400 text-sm">Create Word, Excel & PowerPoint documents with AI assistance</p>
        </div>
      </div>

      {/* Integration Options */}
      <Card className="bg-slate-900/50 border-slate-700/50 p-6">
        <h3 className="text-xl font-bold text-slate-100 mb-4">Choose Your Option</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => setActiveOption('local')}
            className={`p-4 rounded-lg border-2 transition-all ${
              activeOption === 'local'
                ? 'border-orange-500 bg-orange-500/20'
                : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
            }`}
          >
            <HardDrive className="w-8 h-8 mx-auto mb-2 text-orange-400" />
            <div className="text-sm font-semibold text-slate-200">Local Generation</div>
            <div className="text-xs text-slate-400 mt-1">No account needed</div>
          </button>

          <button
            onClick={() => { setActiveOption('microsoft'); checkIntegrationStatus(); }}
            className={`p-4 rounded-lg border-2 transition-all ${
              activeOption === 'microsoft'
                ? 'border-blue-500 bg-blue-500/20'
                : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
            }`}
          >
            <Cloud className="w-8 h-8 mx-auto mb-2 text-blue-400" />
            <div className="text-sm font-semibold text-slate-200">Microsoft 365</div>
            <div className="text-xs text-slate-400 mt-1">OneDrive integration</div>
          </button>

          <button
            onClick={() => { setActiveOption('google'); checkIntegrationStatus(); }}
            className={`p-4 rounded-lg border-2 transition-all ${
              activeOption === 'google'
                ? 'border-green-500 bg-green-500/20'
                : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
            }`}
          >
            <Cloud className="w-8 h-8 mx-auto mb-2 text-green-400" />
            <div className="text-sm font-semibold text-slate-200">Google Workspace</div>
            <div className="text-xs text-slate-400 mt-1">Drive integration</div>
          </button>
        </div>
      </Card>

      {/* Local Generation Option */}
      {activeOption === 'local' && (
        <Tabs defaultValue="word" className="w-full">
          <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
            <TabsTrigger value="word" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-red-500 data-[state=active]:text-slate-950">
              <FileText className="w-4 h-4 mr-2" />
              Word
            </TabsTrigger>
            <TabsTrigger value="excel" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-red-500 data-[state=active]:text-slate-950">
              <Table className="w-4 h-4 mr-2" />
              Excel
            </TabsTrigger>
            <TabsTrigger value="powerpoint" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-red-500 data-[state=active]:text-slate-950">
              <Presentation className="w-4 h-4 mr-2" />
              PowerPoint
            </TabsTrigger>
          </TabsList>

          {/* Word Document Creator */}
          <TabsContent value="word" className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <h3 className="text-xl font-bold text-slate-100 mb-4">Create Word Document</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Document Title</label>
                  <Input
                    placeholder="Enter document title..."
                    value={wordTitle}
                    onChange={(e) => setWordTitle(e.target.value)}
                    className="bg-slate-800 border-slate-600 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Heading (Optional)</label>
                  <Input
                    placeholder="Enter heading..."
                    value={wordHeading}
                    onChange={(e) => setWordHeading(e.target.value)}
                    className="bg-slate-800 border-slate-600 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Paragraphs</label>
                  {wordParagraphs.map((para, index) => (
                    <div key={index} className="flex gap-2 mb-2">
                      <Textarea
                        placeholder={`Paragraph ${index + 1}...`}
                        value={para}
                        onChange={(e) => updateWordParagraph(index, e.target.value)}
                        className="bg-slate-800 border-slate-600 text-slate-100"
                        rows={3}
                      />
                      {wordParagraphs.length > 1 && (
                        <Button
                          onClick={() => removeWordParagraph(index)}
                          variant="outline"
                          className="border-red-500/30 hover:border-red-500 text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    onClick={addWordParagraph}
                    variant="outline"
                    className="w-full border-orange-500/30 hover:border-orange-500 text-orange-400"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Paragraph
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Button
                    onClick={() => createWordDocument(false)}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Download className="w-5 h-5 mr-2" />
                        Download
                      </>
                    )}
                  </Button>
                  <ShareButton
                    onClick={() => createWordDocument(true)}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white border-0"
                    label="Share"
                  />
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* Excel Spreadsheet Creator */}
          <TabsContent value="excel" className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <h3 className="text-xl font-bold text-slate-100 mb-4">Create Excel Spreadsheet</h3>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Filename</label>
                    <Input
                      placeholder="MySpreadsheet"
                      value={excelFilename}
                      onChange={(e) => setExcelFilename(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Sheet Name</label>
                    <Input
                      placeholder="Sheet1"
                      value={excelSheetName}
                      onChange={(e) => setExcelSheetName(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Headers</label>
                  <div className="grid grid-cols-3 gap-2">
                    {excelHeaders.map((header, index) => (
                      <Input
                        key={index}
                        placeholder={`Column ${index + 1}`}
                        value={header}
                        onChange={(e) => updateExcelHeader(index, e.target.value)}
                        className="bg-slate-800 border-slate-600 text-slate-100"
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Data Rows</label>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {excelData.map((row, rowIndex) => (
                      <div key={rowIndex} className="flex gap-2">
                        {row.map((cell, colIndex) => (
                          <Input
                            key={colIndex}
                            placeholder={`R${rowIndex + 1}C${colIndex + 1}`}
                            value={cell}
                            onChange={(e) => updateExcelCell(rowIndex, colIndex, e.target.value)}
                            className="bg-slate-800 border-slate-600 text-slate-100"
                          />
                        ))}
                        {excelData.length > 1 && (
                          <Button
                            onClick={() => removeExcelRow(rowIndex)}
                            variant="outline"
                            className="border-red-500/30 hover:border-red-500 text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                  <Button
                    onClick={addExcelRow}
                    variant="outline"
                    className="w-full mt-2 border-orange-500/30 hover:border-orange-500 text-orange-400"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Row
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Button
                    onClick={() => createExcelSpreadsheet(false)}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Download className="w-5 h-5 mr-2" />
                        Download
                      </>
                    )}
                  </Button>
                  <ShareButton
                    onClick={() => createExcelSpreadsheet(true)}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white border-0"
                    label="Share"
                  />
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* PowerPoint Presentation Creator */}
          <TabsContent value="powerpoint" className="space-y-4">
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <h3 className="text-xl font-bold text-slate-100 mb-4">Create PowerPoint Presentation</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Presentation Title</label>
                  <Input
                    placeholder="Enter presentation title..."
                    value={pptTitle}
                    onChange={(e) => setPptTitle(e.target.value)}
                    className="bg-slate-800 border-slate-600 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Slides</label>
                  <div className="space-y-4 max-h-96 overflow-y-auto">
                    {pptSlides.map((slide, slideIndex) => (
                      <Card key={slideIndex} className="bg-slate-800/50 border-slate-700/50 p-4">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-sm font-semibold text-slate-300">Slide {slideIndex + 1}</span>
                          {pptSlides.length > 1 && (
                            <Button
                              onClick={() => removePptSlide(slideIndex)}
                              variant="outline"
                              size="sm"
                              className="border-red-500/30 hover:border-red-500 text-red-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                        
                        <div className="space-y-3">
                          <Select
                            value={slide.type}
                            onValueChange={(value) => updatePptSlide(slideIndex, 'type', value)}
                          >
                            <SelectTrigger className="bg-slate-700 border-slate-600 text-slate-100">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-slate-800 border-slate-600">
                              <SelectItem value="title">Title Slide</SelectItem>
                              <SelectItem value="bullet">Bullet Points</SelectItem>
                              <SelectItem value="blank">Blank Slide</SelectItem>
                            </SelectContent>
                          </Select>

                          <Input
                            placeholder="Slide title..."
                            value={slide.title}
                            onChange={(e) => updatePptSlide(slideIndex, 'title', e.target.value)}
                            className="bg-slate-700 border-slate-600 text-slate-100"
                          />

                          {slide.type !== 'blank' && (
                            <div className="space-y-2">
                              {slide.content.map((item, contentIndex) => (
                                <Input
                                  key={contentIndex}
                                  placeholder={slide.type === 'title' ? 'Subtitle...' : `Bullet ${contentIndex + 1}...`}
                                  value={item}
                                  onChange={(e) => updatePptSlideContent(slideIndex, contentIndex, e.target.value)}
                                  className="bg-slate-700 border-slate-600 text-slate-100"
                                />
                              ))}
                              {slide.type === 'bullet' && (
                                <Button
                                  onClick={() => addPptBullet(slideIndex)}
                                  variant="outline"
                                  size="sm"
                                  className="w-full border-orange-500/30 hover:border-orange-500 text-orange-400"
                                >
                                  <Plus className="w-3 h-3 mr-1" />
                                  Add Bullet
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                  <Button
                    onClick={addPptSlide}
                    variant="outline"
                    className="w-full mt-2 border-orange-500/30 hover:border-orange-500 text-orange-400"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Slide
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Button
                    onClick={() => createPowerPointPresentation(false)}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Download className="w-5 h-5 mr-2" />
                        Download
                      </>
                    )}
                  </Button>
                  <ShareButton
                    onClick={() => createPowerPointPresentation(true)}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white border-0"
                    label="Share"
                  />
                </div>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Microsoft 365 Option */}
      {activeOption === 'microsoft' && (
        <Card className="bg-slate-900/50 border-slate-700/50 p-6">
          <h3 className="text-xl font-bold text-slate-100 mb-4">Microsoft 365 Integration</h3>
          {integrationStatus && (
            <div className="space-y-4">
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <p className="text-slate-300">{integrationStatus.microsoft.message}</p>
                <p className="text-sm text-slate-400 mt-2">
                  To set up Microsoft 365 integration, you'll need to create an app in Azure Active Directory.
                </p>
                <a
                  href={integrationStatus.microsoft.setup_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg"
                >
                  Setup Microsoft Integration →
                </a>
              </div>
              <div className="text-sm text-slate-400">
                <p className="font-semibold mb-2">Features with Microsoft 365:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Edit Word documents in OneDrive</li>
                  <li>Full Excel manipulation with formulas</li>
                  <li>Advanced PowerPoint features</li>
                  <li>Real-time collaboration</li>
                  <li>Auto-save to cloud</li>
                </ul>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Google Workspace Option */}
      {activeOption === 'google' && (
        <Card className="bg-slate-900/50 border-slate-700/50 p-6">
          <h3 className="text-xl font-bold text-slate-100 mb-4">Google Workspace Integration</h3>
          {integrationStatus && (
            <div className="space-y-4">
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                <p className="text-slate-300">{integrationStatus.google.message}</p>
                <p className="text-sm text-slate-400 mt-2">
                  To set up Google Workspace integration, you'll need to create a project in Google Cloud Console.
                </p>
                <a
                  href={integrationStatus.google.setup_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-4 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg"
                >
                  Setup Google Integration →
                </a>
              </div>
              <div className="text-sm text-slate-400">
                <p className="font-semibold mb-2">Features with Google Workspace:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Create and edit Google Docs</li>
                  <li>Google Sheets with live formulas</li>
                  <li>Google Slides presentations</li>
                  <li>Real-time collaboration</li>
                  <li>Cloud storage in Drive</li>
                </ul>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Info Card */}
      <Card className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border-orange-500/20 p-4">
        <p className="text-xs text-slate-300">
          <strong className="text-orange-400">✨ Tribe Office:</strong> Create professional Word documents, Excel spreadsheets, and PowerPoint presentations instantly. Local generation works immediately with no setup required. Cloud integrations available for advanced features.
        </p>
      </Card>
    </div>
  );
};

export default TribeOffice;
