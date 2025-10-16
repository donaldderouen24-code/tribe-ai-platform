import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Play, Upload, ThumbsUp, MessageSquare, Eye, Search, Radio } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TribeTV = () => {
  const [videos, setVideos] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [userLiked, setUserLiked] = useState(false);

  // Upload form state
  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    category: 'comedy',
    file: null
  });

  const categories = [
    { id: 'all', name: 'All Videos', icon: '📺' },
    { id: 'drama', name: 'Drama', icon: '🎭' },
    { id: 'comedy', name: 'Comedy', icon: '😂' },
    { id: 'action', name: 'Action', icon: '💥' },
    { id: 'kids', name: 'Kids', icon: '👶' },
    { id: 'sports', name: 'Sports', icon: '⚽' },
    { id: 'political', name: 'Political', icon: '🗳️' },
    { id: 'news', name: 'News', icon: '📰' }
  ];

  useEffect(() => {
    loadVideos();
  }, [activeCategory]);

  const loadVideos = async () => {
    try {
      // Get both YouTube trending and user uploads
      const [youtubeRes, userRes] = await Promise.all([
        axios.get(`${API}/youtube/search`, {
          params: { 
            query: activeCategory === 'music' ? 'music' : 'trending',
            category: activeCategory === 'all' ? 'all' : activeCategory,
            max_results: 10
          }
        }).catch(() => ({ data: { videos: [] } })),
        axios.get(`${API}/tv/videos`, { 
          params: activeCategory !== 'all' ? { category: activeCategory } : {} 
        }).catch(() => ({ data: { videos: [] } }))
      ]);

      const youtubeVideos = youtubeRes.data.videos || [];
      const userVideos = userRes.data.videos || [];
      
      // Combine results
      setVideos([...youtubeVideos, ...userVideos]);
    } catch (error) {
      console.error('Load videos error:', error);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    
    if (!uploadForm.file) {
      toast.error('Please select a video file');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('title', uploadForm.title);
    formData.append('description', uploadForm.description);
    formData.append('category', uploadForm.category);
    formData.append('file', uploadForm.file);

    try {
      await axios.post(`${API}/tv/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true
      });
      toast.success('🎉 Video uploaded successfully! Your channel is now live!');
      setUploadForm({ title: '', description: '', category: 'comedy', file: null });
      loadVideos();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to upload video';
      toast.error(errorMsg);
      if (error.response?.status === 401 || error.response?.status === 404) {
        toast.info('Please create an account or login first', { duration: 5000 });
      }
    } finally {
      setUploading(false);
    }
  };

  const loadComments = async (videoId) => {
    try {
      const response = await axios.get(`${API}/tv/comments/${videoId}`);
      setComments(response.data.comments || []);
    } catch (error) {
      console.error('Load comments error:', error);
    }
  };

  const handleLike = async (videoId) => {
    try {
      const response = await axios.post(`${API}/tv/like/${videoId}`, {}, { withCredentials: true });
      setUserLiked(response.data.liked);
      toast.success(response.data.liked ? 'Liked!' : 'Like removed');
      if (selectedVideo) {
        setSelectedVideo({
          ...selectedVideo,
          likes: selectedVideo.likes + (response.data.liked ? 1 : -1)
        });
      }
      loadVideos();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to like');
    }
  };

  const handleSubscribe = async (channelId) => {
    try {
      const response = await axios.post(`${API}/tv/subscribe/${channelId}`, {}, { withCredentials: true });
      setIsSubscribed(response.data.subscribed);
      toast.success(response.data.subscribed ? 'Subscribed!' : 'Unsubscribed');
      if (selectedChannel) {
        setSelectedChannel({
          ...selectedChannel,
          subscribers: selectedChannel.subscribers + (response.data.subscribed ? 1 : -1)
        });
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to subscribe');
    }
  };

  const loadChannel = async (channelId) => {
    try {
      const response = await axios.get(`${API}/tv/channel/${channelId}`, { withCredentials: true });
      setSelectedChannel(response.data.channel);
      setIsSubscribed(response.data.channel.is_subscribed);
    } catch (error) {
      console.error('Load channel error:', error);
    }
  };

  const handleComment = async () => {
    if (!newComment.trim() || !selectedVideo) return;

    try {
      await axios.post(`${API}/tv/comment`, {
        video_id: selectedVideo.id,
        comment: newComment
      }, { withCredentials: true });
      setNewComment('');
      loadComments(selectedVideo.id);
      toast.success('Comment added!');
    } catch (error) {
      toast.error('Failed to add comment');
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      loadVideos();
      return;
    }

    try {
      // Search both YouTube and user uploads
      const [youtubeRes, userRes] = await Promise.all([
        axios.get(`${API}/youtube/search`, {
          params: { 
            query: searchQuery, 
            category: activeCategory === 'all' ? 'all' : activeCategory,
            max_results: 10
          }
        }).catch(() => ({ data: { videos: [] } })),
        axios.get(`${API}/tv/videos`, {
          params: { search: searchQuery }
        }).catch(() => ({ data: { videos: [] } }))
      ]);

      const youtubeVideos = youtubeRes.data.videos || [];
      const userVideos = userRes.data.videos || [];
      
      // Combine results - YouTube first, then user uploads
      setVideos([...youtubeVideos, ...userVideos]);
      
      if (youtubeVideos.length > 0) {
        toast.success(`Found ${youtubeVideos.length} YouTube videos + ${userVideos.length} user uploads`);
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Search failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 bg-gradient-to-br from-red-500/20 to-pink-500/20 rounded-2xl flex items-center justify-center">
            <Play className="w-8 h-8 text-red-400" />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-100" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="bg-gradient-to-r from-red-400 to-pink-400 bg-clip-text text-transparent">Tribe</span>{' '}
              <span className="text-slate-200">TV</span>
            </h2>
            <p className="text-slate-400 text-sm">Watch, Upload & Go Live</p>
          </div>
        </div>

        {/* Search */}
        <div className="flex gap-2 flex-1 max-w-md ml-6">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search videos..."
            className="bg-slate-800 border-slate-600 text-slate-100"
          />
          <Button onClick={handleSearch} className="bg-red-500 hover:bg-red-600">
            <Search className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Categories */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all whitespace-nowrap ${
              activeCategory === cat.id
                ? 'border-red-500 bg-gradient-to-r from-red-500 to-pink-500 text-white'
                : 'border-slate-700 bg-slate-800/50 text-slate-400 hover:border-red-500/50'
            }`}
          >
            <span className="text-lg">{cat.icon}</span>
            <span className="text-sm font-semibold">{cat.name}</span>
          </button>
        ))}
      </div>

      {/* Main Content */}
      <Tabs defaultValue="browse" className="w-full">
        <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1">
          <TabsTrigger value="browse" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500 data-[state=active]:to-pink-500">
            <Play className="w-4 h-4 mr-2" />
            Browse
          </TabsTrigger>
          <TabsTrigger value="upload" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500 data-[state=active]:to-pink-500">
            <Upload className="w-4 h-4 mr-2" />
            Upload
          </TabsTrigger>
          <TabsTrigger value="live" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500 data-[state=active]:to-pink-500">
            <Radio className="w-4 h-4 mr-2" />
            Go Live
          </TabsTrigger>
        </TabsList>

        {/* Browse Tab */}
        <TabsContent value="browse" className="space-y-4">
          {selectedChannel ? (
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <Button onClick={() => setSelectedChannel(null)} variant="outline" className="mb-4">
                ← Back to videos
              </Button>
              
              {/* Channel Header */}
              <div className="flex items-center justify-between mb-6 pb-6 border-b border-slate-700">
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 bg-gradient-to-br from-red-500 to-pink-500 rounded-full flex items-center justify-center text-white font-bold text-4xl">
                    {selectedChannel?.channel_name?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold text-slate-100">{selectedChannel?.channel_name || 'Unknown Channel'}</h2>
                    <p className="text-slate-400">{selectedChannel?.subscribers || 0} subscribers • {selectedChannel?.videos?.length || 0} videos</p>
                    {selectedChannel?.description && (
                      <p className="text-slate-300 mt-2">{selectedChannel.description}</p>
                    )}
                  </div>
                </div>
                <Button 
                  onClick={() => handleSubscribe(selectedChannel.id)}
                  className={`${
                    isSubscribed 
                      ? 'bg-slate-600 hover:bg-slate-700' 
                      : 'bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600'
                  } text-white px-8 py-6 text-lg`}
                >
                  {isSubscribed ? '✓ Subscribed' : 'Subscribe'}
                </Button>
              </div>

              {/* Channel Videos */}
              <div>
                <h3 className="text-xl font-bold text-slate-100 mb-4">Videos</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {selectedChannel.videos?.map(video => (
                    <Card
                      key={video.id}
                      className="bg-slate-800/50 border-slate-700/50 overflow-hidden hover:border-red-500/50 transition-all cursor-pointer"
                      onClick={() => {
                        setSelectedVideo(video);
                        setSelectedChannel(null);
                        loadComments(video.id);
                      }}
                    >
                      <div className="h-40 bg-gradient-to-br from-red-500/20 to-pink-500/20 flex items-center justify-center relative">
                        <Play className="w-12 h-12 text-white/60" />
                      </div>
                      <div className="p-3">
                        <h4 className="font-bold text-slate-100 text-sm line-clamp-2">{video.title}</h4>
                        <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {video.views}
                          </span>
                          <span className="flex items-center gap-1">
                            <ThumbsUp className="w-3 h-3" />
                            {video.likes}
                          </span>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </Card>
          ) : selectedVideo ? (
            <Card className="bg-slate-900/50 border-slate-700/50 p-6">
              <Button onClick={() => setSelectedVideo(null)} variant="outline" className="mb-4">
                ← Back to videos
              </Button>
              
              {/* Video Player */}
              {selectedVideo.source === 'youtube' ? (
                <iframe
                  width="100%"
                  height="500"
                  src={`https://www.youtube.com/embed/${selectedVideo.id}`}
                  title={selectedVideo.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full rounded-lg mb-4"
                />
              ) : (
                <video
                  src={`${API}/tv/stream/${selectedVideo.id}`}
                  controls
                  autoPlay
                  className="w-full rounded-lg mb-4"
                />
              )}

              {/* Video Info */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-2xl font-bold text-slate-100">{selectedVideo.title}</h3>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-slate-400 text-sm">
                      {selectedVideo.views} views
                    </p>
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => handleLike(selectedVideo.id)} 
                        variant="outline" 
                        className={`flex items-center gap-2 ${userLiked ? 'bg-red-500/20 border-red-500' : ''}`}
                      >
                        <ThumbsUp className={`w-4 h-4 ${userLiked ? 'fill-red-500 text-red-500' : ''}`} />
                        {selectedVideo.likes}
                      </Button>
                      <Button variant="outline" className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4" />
                        {selectedVideo.comments_count}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Channel Info with Subscribe */}
                <div className="flex items-center justify-between bg-slate-800/50 p-4 rounded-lg">
                  <div 
                    className="flex items-center gap-3 cursor-pointer hover:opacity-80"
                    onClick={() => loadChannel(selectedVideo?.channel_id)}
                  >
                    <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-pink-500 rounded-full flex items-center justify-center text-white font-bold text-xl">
                      {selectedVideo?.uploader_name?.charAt(0) || 'U'}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-100">{selectedVideo?.uploader_name || 'Unknown User'}</p>
                      <p className="text-xs text-slate-400">Click to view channel</p>
                    </div>
                  </div>
                  <Button 
                    onClick={() => handleSubscribe(selectedVideo.channel_id)}
                    className={`${
                      isSubscribed 
                        ? 'bg-slate-600 hover:bg-slate-700' 
                        : 'bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600'
                    } text-white`}
                  >
                    {isSubscribed ? 'Subscribed' : 'Subscribe'}
                  </Button>
                </div>

                <p className="text-slate-300">{selectedVideo.description}</p>

                {/* Comments Section */}
                <div className="border-t border-slate-700 pt-4">
                  <h4 className="font-bold text-slate-100 mb-4">Comments</h4>
                  
                  <div className="flex gap-2 mb-4">
                    <Input
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Add a comment..."
                      className="bg-slate-800 border-slate-600 text-slate-100"
                    />
                    <Button onClick={handleComment} className="bg-red-500 hover:bg-red-600">
                      Post
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {comments.map(comment => (
                      <div key={comment.id} className="bg-slate-800/50 p-3 rounded-lg">
                        <p className="text-sm font-semibold text-slate-200">{comment.user_name}</p>
                        <p className="text-sm text-slate-300 mt-1">{comment.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {videos.map(video => (
                <Card
                  key={video.id}
                  className="bg-slate-900/50 border-slate-700/50 overflow-hidden hover:border-red-500/50 transition-all cursor-pointer"
                  onClick={() => {
                    setSelectedVideo(video);
                    loadComments(video.id);
                  }}
                >
                  <div 
                    className="h-48 bg-gradient-to-br from-red-500/20 to-pink-500/20 flex items-center justify-center relative"
                    style={video.source === 'youtube' && video.thumbnail ? {
                      backgroundImage: `url(${video.thumbnail})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    } : {}}
                  >
                    {(!video.thumbnail || video.source !== 'youtube') && (
                      <Play className="w-16 h-16 text-white/60" />
                    )}
                    {video.source === 'youtube' && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center hover:bg-black/20 transition-all">
                        <Play className="w-16 h-16 text-white/90" />
                      </div>
                    )}
                    {video.duration > 0 && (
                      <div className="absolute bottom-2 right-2 bg-black/80 px-2 py-1 rounded text-xs text-white">
                        {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                      </div>
                    )}
                    {video.source === 'youtube' && (
                      <div className="absolute top-2 right-2 bg-red-600 px-2 py-1 rounded text-xs text-white font-bold">
                        YouTube
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-slate-100 line-clamp-2 mb-2">{video.title}</h3>
                    <p 
                      className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (video.source !== 'youtube' && video.channel_id) {
                          loadChannel(video.channel_id);
                        }
                      }}
                    >
                      {video.source === 'youtube' ? (video.channel_name || 'Unknown Channel') : (video.uploader_name || 'Unknown Uploader')}
                      {video.source === 'youtube' && ' (YouTube)'}
                    </p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                      {(video.views > 0 || video.source === 'youtube') && (
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          {video.views || 0}
                        </span>
                      )}
                      {(video.likes > 0 || video.source === 'youtube') && (
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="w-3 h-3" />
                          {video.likes || 0}
                        </span>
                      )}
                      {video.source !== 'youtube' && (
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" />
                          {video.comments_count || 0}
                        </span>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {videos.length === 0 && !selectedVideo && (
            <Card className="bg-slate-900/50 border-slate-700/50 p-12 text-center">
              <Play className="w-16 h-16 mx-auto mb-4 text-slate-600" />
              <p className="text-slate-400">No videos found. Be the first to upload!</p>
            </Card>
          )}
        </TabsContent>

        {/* Upload Tab */}
        <TabsContent value="upload">
          <Card className="bg-slate-900/50 border-slate-700/50 p-6">
            <h3 className="text-2xl font-bold text-slate-100 mb-6">Upload Your Video</h3>
            
            <form onSubmit={handleUpload} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Video Title</label>
                <Input
                  required
                  value={uploadForm.title}
                  onChange={(e) => setUploadForm({...uploadForm, title: e.target.value})}
                  placeholder="Enter video title"
                  className="bg-slate-800 border-slate-600 text-slate-100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
                <Textarea
                  required
                  value={uploadForm.description}
                  onChange={(e) => setUploadForm({...uploadForm, description: e.target.value})}
                  placeholder="Describe your video"
                  className="bg-slate-800 border-slate-600 text-slate-100"
                  rows={4}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Category</label>
                <select
                  value={uploadForm.category}
                  onChange={(e) => setUploadForm({...uploadForm, category: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-slate-100"
                >
                  {categories.filter(c => c.id !== 'all').map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Video File</label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setUploadForm({...uploadForm, file: e.target.files[0]})}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-slate-100"
                />
              </div>

              <Button
                type="submit"
                disabled={uploading}
                className="w-full bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white py-6"
              >
                {uploading ? 'Uploading...' : 'Upload Video'}
              </Button>
            </form>
          </Card>
        </TabsContent>

        {/* Go Live Tab */}
        <TabsContent value="live">
          <Card className="bg-slate-900/50 border-slate-700/50 p-12 text-center">
            <Radio className="w-16 h-16 mx-auto mb-4 text-red-400 animate-pulse" />
            <h3 className="text-2xl font-bold text-slate-100 mb-2">Go Live Feature</h3>
            <p className="text-slate-400 mb-6">Start live streaming coming soon!</p>
            <Button className="bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600">
              Coming Soon
            </Button>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TribeTV;
