import { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Line, Rect, Circle, Text as KonvaText, Transformer } from 'react-konva';
import { SketchPicker } from 'react-color';
import { toast } from 'sonner';
import { 
  Palette, Film, Brush, Square, Circle as CircleIcon, Type, 
  Eraser, Download, Upload, Trash2, Undo, Redo, Play, Loader2,
  Pencil, Move, ZoomIn, ZoomOut, Save
} from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Slider } from './ui/slider';
import ShareButton from './ShareButton';
import { shareCanvasImage, shareFile, downloadFile } from '../utils/shareUtils';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TribeStudio = () => {
  // Canvas state
  const [tool, setTool] = useState('brush');
  const [color, setColor] = useState('#000000');
  const [brushSize, setBrushSize] = useState(5);
  const [lines, setLines] = useState([]);
  const [shapes, setShapes] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyStep, setHistoryStep] = useState(0);
  const stageRef = useRef(null);
  const [canvasMode, setCanvasMode] = useState('professional'); // professional or sketch
  
  // AI Animation state
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoStyle, setVideoStyle] = useState('realistic');
  const [aiService, setAiService] = useState('modelscope');
  const [generating, setGenerating] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState(null);
  const [uploadedImage, setUploadedImage] = useState(null);

  // Save to history
  const saveToHistory = () => {
    const newHistory = history.slice(0, historyStep + 1);
    newHistory.push({ lines: [...lines], shapes: [...shapes] });
    setHistory(newHistory);
    setHistoryStep(newHistory.length - 1);
  };

  // Undo
  const handleUndo = () => {
    if (historyStep > 0) {
      const prevState = history[historyStep - 1];
      setLines(prevState.lines);
      setShapes(prevState.shapes);
      setHistoryStep(historyStep - 1);
    }
  };

  // Redo
  const handleRedo = () => {
    if (historyStep < history.length - 1) {
      const nextState = history[historyStep + 1];
      setLines(nextState.lines);
      setShapes(nextState.shapes);
      setHistoryStep(historyStep + 1);
    }
  };

  // Drawing handlers
  const handleMouseDown = (e) => {
    const pos = e.target.getStage().getPointerPosition();
    setIsDrawing(true);

    if (tool === 'brush' || tool === 'eraser') {
      setLines([...lines, { 
        tool: tool, 
        points: [pos.x, pos.y],
        color: tool === 'eraser' ? '#FFFFFF' : color,
        size: brushSize
      }]);
    } else if (tool === 'rectangle') {
      setShapes([...shapes, { 
        type: 'rectangle', 
        x: pos.x, 
        y: pos.y, 
        width: 0, 
        height: 0, 
        color: color,
        id: Date.now()
      }]);
    } else if (tool === 'circle') {
      setShapes([...shapes, { 
        type: 'circle', 
        x: pos.x, 
        y: pos.y, 
        radius: 0, 
        color: color,
        id: Date.now()
      }]);
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;

    const stage = e.target.getStage();
    const point = stage.getPointerPosition();

    if (tool === 'brush' || tool === 'eraser') {
      let lastLine = lines[lines.length - 1];
      lastLine.points = lastLine.points.concat([point.x, point.y]);
      lines.splice(lines.length - 1, 1, lastLine);
      setLines(lines.concat());
    } else if (tool === 'rectangle' && shapes.length > 0) {
      const lastShape = shapes[shapes.length - 1];
      if (lastShape.type === 'rectangle') {
        lastShape.width = point.x - lastShape.x;
        lastShape.height = point.y - lastShape.y;
        setShapes([...shapes]);
      }
    } else if (tool === 'circle' && shapes.length > 0) {
      const lastShape = shapes[shapes.length - 1];
      if (lastShape.type === 'circle') {
        const dx = point.x - lastShape.x;
        const dy = point.y - lastShape.y;
        lastShape.radius = Math.sqrt(dx * dx + dy * dy);
        setShapes([...shapes]);
      }
    }
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
    if (tool !== 'select') {
      saveToHistory();
    }
  };

  // Clear canvas
  const clearCanvas = () => {
    setLines([]);
    setShapes([]);
    saveToHistory();
    toast.success('Canvas cleared');
  };

  // Export canvas
  const exportCanvas = () => {
    const uri = stageRef.current.toDataURL();
    const link = document.createElement('a');
    link.download = 'tribe-studio-art.png';
    link.href = uri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Artwork exported!');
  };

  // Share canvas artwork
  const handleShareCanvas = async () => {
    const canvas = stageRef.current.toCanvas();
    const fileName = `tribe-studio-${Date.now()}.png`;
    
    await shareCanvasImage(
      canvas,
      fileName,
      'Tribe Studio Artwork',
      exportCanvas // Fallback to download
    );
  };

  // AI Video Generation
  const generateVideo = async () => {
    if (!videoPrompt.trim() && !uploadedImage) {
      toast.error('Please enter a prompt or upload an image');
      return;
    }

    setGenerating(true);
    setGeneratedVideo(null);

    try {
      const formData = new FormData();
      formData.append('prompt', videoPrompt);
      formData.append('style', videoStyle);
      formData.append('service', aiService);
      
      if (uploadedImage) {
        formData.append('image', uploadedImage);
      }

      const response = await axios.post(`${API}/studio/generate-video`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setGeneratedVideo(response.data.video_url);
      toast.success('Video generated successfully!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to generate video');
    } finally {
      setGenerating(false);
    }
  };

  // Handle image upload
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadedImage(file);
      toast.success('Image uploaded');
    }
  };

  // Share generated video
  const handleShareVideo = async () => {
    if (!generatedVideo) return;
    
    try {
      // Fetch the video as blob
      const response = await fetch(generatedVideo);
      const blob = await response.blob();
      
      const fileName = `tribe-studio-video-${Date.now()}.mp4`;
      
      await shareFile({
        title: 'Tribe Studio AI Video',
        text: `Check out my AI-generated video created with Tribe Studio! Prompt: ${videoPrompt}`,
        file: blob,
        fileName: fileName,
        onFallback: () => {
          // Fallback: download the video
          const link = document.createElement('a');
          link.href = generatedVideo;
          link.download = fileName;
          link.click();
        }
      });
    } catch (error) {
      console.error('Failed to share video:', error);
      toast.error('Failed to share video');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-2xl flex items-center justify-center">
          <Palette className="w-8 h-8 text-purple-400" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
            <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Tribe</span>{' '}
            <span className="text-slate-200">Studio</span>
          </h2>
          <p className="text-slate-400 text-sm">Creative canvas & AI animation studio</p>
        </div>
      </div>

      <Tabs defaultValue="canvas" className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
          <TabsTrigger value="canvas" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-500 data-[state=active]:text-slate-950">
            <Palette className="w-4 h-4 mr-2" />
            Digital Canvas
          </TabsTrigger>
          <TabsTrigger value="animation" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-500 data-[state=active]:text-slate-950">
            <Film className="w-4 h-4 mr-2" />
            AI Animation
          </TabsTrigger>
        </TabsList>

        {/* Digital Canvas Tab */}
        <TabsContent value="canvas" className="space-y-4">
          {/* Canvas Mode Selector */}
          <Card className="bg-slate-900/50 border-slate-700/50 p-4">
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <Button
                  onClick={() => setCanvasMode('professional')}
                  variant={canvasMode === 'professional' ? 'default' : 'outline'}
                  className={canvasMode === 'professional' ? 'bg-purple-500 hover:bg-purple-600' : ''}
                >
                  <Brush className="w-4 h-4 mr-2" />
                  Professional
                </Button>
                <Button
                  onClick={() => setCanvasMode('sketch')}
                  variant={canvasMode === 'sketch' ? 'default' : 'outline'}
                  className={canvasMode === 'sketch' ? 'bg-pink-500 hover:bg-pink-600' : ''}
                >
                  <Pencil className="w-4 h-4 mr-2" />
                  Sketch Style
                </Button>
              </div>
            </div>
          </Card>

          {/* Tools Toolbar */}
          <Card className="bg-slate-900/50 border-slate-700/50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Drawing Tools */}
              <div className="flex gap-2 border-r border-slate-700 pr-3">
                <Button
                  onClick={() => setTool('brush')}
                  variant={tool === 'brush' ? 'default' : 'outline'}
                  size="sm"
                  className={tool === 'brush' ? 'bg-purple-500' : ''}
                >
                  <Brush className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => setTool('eraser')}
                  variant={tool === 'eraser' ? 'default' : 'outline'}
                  size="sm"
                  className={tool === 'eraser' ? 'bg-purple-500' : ''}
                >
                  <Eraser className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => setTool('rectangle')}
                  variant={tool === 'rectangle' ? 'default' : 'outline'}
                  size="sm"
                  className={tool === 'rectangle' ? 'bg-purple-500' : ''}
                >
                  <Square className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => setTool('circle')}
                  variant={tool === 'circle' ? 'default' : 'outline'}
                  size="sm"
                  className={tool === 'circle' ? 'bg-purple-500' : ''}
                >
                  <CircleIcon className="w-4 h-4" />
                </Button>
              </div>

              {/* Color Picker */}
              <div className="relative">
                <Button
                  onClick={() => setShowColorPicker(!showColorPicker)}
                  variant="outline"
                  size="sm"
                  style={{ backgroundColor: color }}
                  className="w-12 h-10"
                >
                  <Palette className="w-4 h-4" style={{ color: color === '#000000' ? '#ffffff' : '#000000' }} />
                </Button>
                {showColorPicker && (
                  <div className="absolute z-50 mt-2">
                    <div className="fixed inset-0" onClick={() => setShowColorPicker(false)} />
                    <SketchPicker color={color} onChange={(c) => setColor(c.hex)} />
                  </div>
                )}
              </div>

              {/* Brush Size */}
              <div className="flex items-center gap-2 border-l border-slate-700 pl-3">
                <span className="text-xs text-slate-400">Size:</span>
                <Slider
                  value={[brushSize]}
                  onValueChange={(val) => setBrushSize(val[0])}
                  min={1}
                  max={50}
                  step={1}
                  className="w-32"
                />
                <span className="text-xs text-slate-300 w-8">{brushSize}px</span>
              </div>

              {/* History Controls */}
              <div className="flex gap-2 border-l border-slate-700 pl-3">
                <Button onClick={handleUndo} variant="outline" size="sm" disabled={historyStep <= 0}>
                  <Undo className="w-4 h-4" />
                </Button>
                <Button onClick={handleRedo} variant="outline" size="sm" disabled={historyStep >= history.length - 1}>
                  <Redo className="w-4 h-4" />
                </Button>
              </div>

              {/* Actions */}
              <div className="flex gap-2 border-l border-slate-700 pl-3 ml-auto">
                <Button onClick={clearCanvas} variant="outline" size="sm" className="text-red-400 border-red-400/30">
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear
                </Button>
                <ShareButton 
                  onClick={handleShareCanvas}
                  variant="outline"
                  size="sm"
                  className="text-purple-400 border-purple-400/30 hover:border-purple-400"
                  label="Share"
                />
              </div>
            </div>
          </Card>

          {/* Canvas Area */}
          <Card className="bg-slate-900/50 border-slate-700/50 p-4">
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '8px', overflow: 'hidden' }}>
              <Stage
                width={window.innerWidth > 1200 ? 1100 : 800}
                height={600}
                onMouseDown={handleMouseDown}
                onMousemove={handleMouseMove}
                onMouseup={handleMouseUp}
                ref={stageRef}
                className={canvasMode === 'sketch' ? 'cursor-crosshair' : 'cursor-default'}
              >
                <Layer>
                  {/* Render Lines */}
                  {lines.map((line, i) => (
                    <Line
                      key={i}
                      points={line.points}
                      stroke={line.color}
                      strokeWidth={line.size}
                      tension={0.5}
                      lineCap="round"
                      lineJoin="round"
                      globalCompositeOperation={line.tool === 'eraser' ? 'destination-out' : 'source-over'}
                    />
                  ))}
                  
                  {/* Render Shapes */}
                  {shapes.map((shape) => {
                    if (shape.type === 'rectangle') {
                      return (
                        <Rect
                          key={shape.id}
                          x={shape.x}
                          y={shape.y}
                          width={shape.width}
                          height={shape.height}
                          stroke={shape.color}
                          strokeWidth={2}
                        />
                      );
                    } else if (shape.type === 'circle') {
                      return (
                        <Circle
                          key={shape.id}
                          x={shape.x}
                          y={shape.y}
                          radius={shape.radius}
                          stroke={shape.color}
                          strokeWidth={2}
                        />
                      );
                    }
                    return null;
                  })}
                </Layer>
              </Stage>
            </div>
          </Card>
        </TabsContent>

        {/* AI Animation Tab */}
        <TabsContent value="animation" className="space-y-4">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-xl font-bold text-slate-100 mb-4">AI Video Generation (Free Services)</h3>
            
            <div className="space-y-4">
              {/* Service Selection */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">AI Service</label>
                <Select value={aiService} onValueChange={setAiService}>
                  <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="modelscope">ModelScope (HuggingFace) - Free</SelectItem>
                    <SelectItem value="hunyuan">HunyuanVideo (Tencent) - Free</SelectItem>
                    <SelectItem value="mochi">Mochi (Genmo) - Free</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Video Prompt */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Video Description</label>
                <Textarea
                  placeholder="Describe the video you want to create... (e.g., 'A cat walking through a magical forest')"
                  value={videoPrompt}
                  onChange={(e) => setVideoPrompt(e.target.value)}
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={4}
                />
              </div>

              {/* Style Selection */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Video Style</label>
                <Select value={videoStyle} onValueChange={setVideoStyle}>
                  <SelectTrigger className="bg-slate-800 border-slate-600 text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-600">
                    <SelectItem value="realistic">Realistic</SelectItem>
                    <SelectItem value="cartoon">Cartoon/Animated</SelectItem>
                    <SelectItem value="anime">Anime Style</SelectItem>
                    <SelectItem value="cinematic">Cinematic</SelectItem>
                    <SelectItem value="sketch">Sketch/Hand-drawn</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Image Upload (Optional) */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Upload Image (Optional - for Image-to-Video)</label>
                <div className="grid grid-cols-2 gap-3">
                  {/* Camera Capture */}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <div className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-lg hover:border-purple-500/50 transition-all text-center">
                      <Upload className="w-4 h-4 text-purple-400" />
                      <span className="text-sm text-purple-300">Take Photo</span>
                    </div>
                  </label>
                  
                  {/* File Upload */}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <div className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 border border-blue-500/30 rounded-lg hover:border-blue-500/50 transition-all text-center">
                      <Upload className="w-4 h-4 text-blue-400" />
                      <span className="text-sm text-blue-300">Choose File</span>
                    </div>
                  </label>
                </div>
                {uploadedImage && (
                  <p className="text-xs text-green-400 mt-2">✓ Image uploaded: {uploadedImage.name}</p>
                )}
              </div>

              {/* Generate Button */}
              <Button
                onClick={generateVideo}
                disabled={generating}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Generating Video... (This may take 1-2 minutes)
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 mr-2" />
                    Generate AI Video
                  </>
                )}
              </Button>

              {/* Generated Video Display */}
              {generatedVideo && (
                <Card className="bg-slate-800/50 border-slate-700/50 p-4 mt-4">
                  <h4 className="text-lg font-semibold text-slate-200 mb-3">Generated Video:</h4>
                  <video
                    src={generatedVideo}
                    controls
                    className="w-full rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <ShareButton
                      onClick={handleShareVideo}
                      className="w-full bg-purple-500 hover:bg-purple-600 text-white border-0"
                      label="Share Video"
                    />
                    <Button
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = generatedVideo;
                        link.download = 'tribe-studio-video.mp4';
                        link.click();
                      }}
                      className="w-full bg-green-500 hover:bg-green-600"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Video
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          </Card>

          {/* Info Card */}
          <Card className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-500/20 p-4">
            <p className="text-xs text-slate-300">
              <strong className="text-purple-400">✨ Free AI Animation:</strong> Using open-source AI models (ModelScope, HunyuanVideo, Mochi). 
              Video generation takes 1-2 minutes. Results may vary based on prompt complexity. For best results, be specific and descriptive!
            </p>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TribeStudio;
