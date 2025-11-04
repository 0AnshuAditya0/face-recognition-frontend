"use client";
import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import Image from 'next/image';

export default function App() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [activeTab, setActiveTab] = useState('recognize');
  
  // Add person state - FIXED: starts as false
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonImage, setNewPersonImage] = useState(null);
  const [newPersonPreview, setNewPersonPreview] = useState(null);
  const [addingPerson, setAddingPerson] = useState(false);
  
  // Camera state
  const [isStreaming, setIsStreaming] = useState(false);
  const [faces, setFaces] = useState([]);
  const [fps, setFps] = useState(0);
  const [detectionStats, setDetectionStats] = useState({ total: 0, unique_people: 0 });
  
  const fileInputRef = useRef(null);
  const addPersonInputRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const streamCanvasRef = useRef(null);
  const streamIntervalRef = useRef(null);
  const fpsIntervalRef = useRef(null);
  const lastFrameTime = useRef(Date.now());

  const API_URL = 'http://127.0.0.1:5000/api';

  useEffect(() => {
    fetchModelInfo();
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const fetchModelInfo = async () => {
    try {
      const response = await axios.get(`${API_URL}/model-info`);
      setModelInfo(response.data);
    } catch (err) {
      console.error('Failed to fetch model info:', err);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      setPreview(URL.createObjectURL(file));
      setResults(null);
      setError(null);
    }
  };

  const handleAddPersonImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setNewPersonImage(file);
      setNewPersonPreview(URL.createObjectURL(file));
    }
  };

  const recognizeFace = async () => {
    if (!selectedImage) return;
    if (!modelInfo?.trained) {
      alert('Please train the model first!');
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('image', selectedImage);

    try {
      const response = await axios.post(`${API_URL}/recognize`, formData);
      setResults(response.data);
      drawBoundingBoxes(response.data.results);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.detail || 'Recognition failed');
    } finally {
      setLoading(false);
    }
  };

  // IMPROVED handleAddPerson with better validation
  const handleAddPerson = async () => {
    // Validation
    if (!newPersonName.trim()) {
      alert('❌ Please enter a name');
      return;
    }
    
    if (!newPersonImage) {
      alert('❌ Please select an image');
      return;
    }
    
    // Check for spaces in name
    if (newPersonName.includes(' ')) {
      alert('❌ Please use underscores (_) instead of spaces in the name.\nExample: "John_Doe" instead of "John Doe"');
      return;
    }

    setAddingPerson(true);
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append('name', newPersonName.trim());
      formData.append('image', newPersonImage);

      console.log('Sending request to add person:', newPersonName);

      const response = await axios.post(`${API_URL}/add-person`, formData, {
        headers: { 
          'Content-Type': 'multipart/form-data' 
        },
        timeout: 30000 // 30 second timeout
      });

      console.log('Response:', response.data);

      if (response.data.success) {
        alert(`✅ Successfully added ${newPersonName} to database!\n\nTotal faces: ${response.data.stats?.num_faces || 'N/A'}\nTotal people: ${response.data.stats?.num_people || 'N/A'}`);
        
        // Reset form
        setShowAddModal(false);
        setNewPersonName('');
        setNewPersonImage(null);
        setNewPersonPreview(null);
        
        // Refresh model info
        fetchModelInfo();
      } else {
        alert('❌ Error: ' + (response.data.detail || response.data.error || 'Unknown error occurred'));
      }
    } catch (err) {
      console.error('Error adding person:', err);
      
      let errorMessage = 'Failed to add person. ';
      
      if (err.response) {
        // Server responded with error
        errorMessage += err.response.data?.detail || err.response.data?.error || err.response.statusText;
      } else if (err.request) {
        // Request made but no response
        errorMessage += 'No response from server. Please check if the backend is running.';
      } else {
        // Error setting up request
        errorMessage += err.message;
      }
      
      alert('❌ ' + errorMessage);
      setError(errorMessage);
    } finally {
      setAddingPerson(false);
    }
  };

  const drawBoundingBoxes = (faces) => {
    if (!canvasRef.current || !preview) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = new window.Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      faces.forEach(face => {
        const { top, right, bottom, left } = face.location;
        const width = right - left;
        const height = bottom - top;
        
        ctx.strokeStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
        ctx.lineWidth = 4;
        ctx.strokeRect(left, top, width, height);

        const cornerSize = 15;
        ctx.lineWidth = 5;
        
        ctx.beginPath();
        ctx.moveTo(left, top + cornerSize);
        ctx.lineTo(left, top);
        ctx.lineTo(left + cornerSize, top);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(right - cornerSize, top);
        ctx.lineTo(right, top);
        ctx.lineTo(right, top + cornerSize);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(left, bottom - cornerSize);
        ctx.lineTo(left, bottom);
        ctx.lineTo(left + cornerSize, bottom);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(right - cornerSize, bottom);
        ctx.lineTo(right, bottom);
        ctx.lineTo(right, bottom - cornerSize);
        ctx.stroke();

        const label = face.name;
        ctx.font = 'bold 20px Arial';
        const textWidth = ctx.measureText(label).width;
        
        ctx.fillStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
        ctx.fillRect(left, top - 35, textWidth + 20, 35);

        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, left + 10, top - 10);
      });
    };

    img.onerror = () => {
      console.error('Failed to load image for annotation');
    };

    img.src = preview;
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
          frameRate: { ideal: 30 }
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setIsStreaming(true);
          startFaceDetection();
        };
      }
    } catch (error) {
      alert('Error accessing camera: ' + error.message);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    
    if (streamIntervalRef.current) {
      clearInterval(streamIntervalRef.current);
      streamIntervalRef.current = null;
    }
    
    if (fpsIntervalRef.current) {
      clearInterval(fpsIntervalRef.current);
      fpsIntervalRef.current = null;
    }
    
    setIsStreaming(false);
    setFaces([]);
    setFps(0);
    setDetectionStats({ total: 0, unique_people: 0 });
  };

  const startFaceDetection = () => {
    let frameCount = 0;
    let lastFpsUpdate = Date.now();
    let isProcessing = false;

    fpsIntervalRef.current = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - lastFpsUpdate) / 1000;
      if (elapsed > 0) {
        setFps(Math.round(frameCount / elapsed));
        frameCount = 0;
        lastFpsUpdate = now;
      }
    }, 1000);

    const detectFaces = async () => {
      if (!videoRef.current || !streamCanvasRef.current || isProcessing) return;
      if (!videoRef.current.readyState === 4) return;

      isProcessing = true;
      
      try {
        const video = videoRef.current;
        const canvas = streamCanvasRef.current;
        const ctx = canvas.getContext('2d');

        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/jpeg', 0.6);

        const response = await axios.post(`${API_URL}/recognize-stream`, {
          image: imageData
        }, {
          timeout: 5000
        });

        if (response.data.success) {
          const detectedFaces = response.data.faces || [];
          setFaces(detectedFaces);
          drawCameraOverlays(ctx, detectedFaces);
          frameCount++;
        }
      } catch (error) {
        console.error('Detection error:', error);
      } finally {
        isProcessing = false;
      }
    };

    const fetchStats = async () => {
      try {
        const res = await axios.get(`${API_URL}/database/stats`);
        if (res.data?.success) {
          setDetectionStats({
            total: res.data.stats?.total || 0,
            unique_people: res.data.stats?.unique_people || 0,
          });
        }
      } catch (e) {
        console.error('Stats error:', e);
      }
    };

    streamIntervalRef.current = setInterval(detectFaces, 150);
    const statsInterval = setInterval(fetchStats, 2000);
    fetchStats();

    return () => {
      if (streamIntervalRef.current) clearInterval(streamIntervalRef.current);
      if (statsInterval) clearInterval(statsInterval);
    };
  };

  const drawCameraOverlays = (ctx, detectedFaces) => {
    detectedFaces.forEach(face => {
      const { top, right, bottom, left } = face.location;
      const width = right - left;
      const height = bottom - top;

      ctx.strokeStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
      ctx.lineWidth = 3;
      ctx.strokeRect(left, top, width, height);

      const cornerSize = 20;
      ctx.lineWidth = 4;
      
      ctx.beginPath();
      ctx.moveTo(left, top + cornerSize);
      ctx.lineTo(left, top);
      ctx.lineTo(left + cornerSize, top);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(right - cornerSize, top);
      ctx.lineTo(right, top);
      ctx.lineTo(right, top + cornerSize);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(left, bottom - cornerSize);
      ctx.lineTo(left, bottom);
      ctx.lineTo(left + cornerSize, bottom);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(right - cornerSize, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, bottom - cornerSize);
      ctx.stroke();

      const label = face.name === 'Unknown' ? `Unknown` : `✓ ${face.name}`;
      ctx.font = 'bold 18px Arial';
      const textWidth = ctx.measureText(label).width;
      
      ctx.fillStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
      ctx.fillRect(left, top - 35, textWidth + 16, 35);

      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, left + 8, top - 12);

      ctx.strokeStyle = face.name === 'Unknown' 
        ? 'rgba(239, 68, 68, 0.3)' 
        : 'rgba(16, 185, 129, 0.3)';
      ctx.lineWidth = 2;
      const scanY = top + ((Date.now() % 2000) / 2000) * height;
      ctx.beginPath();
      ctx.moveTo(left, scanY);
      ctx.lineTo(right, scanY);
      ctx.stroke();
    });
  };

  return (
    <div className="min-h-screen bg-pink-200 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-6xl font-bold text-violet-800 mb-3">
             Face Recognition System
          </h1>
          <p className="text-gray-600 text-lg">
            ML powered face recogition system 
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <div className="grid md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-3xl mb-2">{modelInfo?.trained ? '✅' : '❌'}</div>
              <div className="text-sm font-semibold text-gray-700">Model Status</div>
              <div className="text-xs text-gray-500">{modelInfo?.trained ? 'Ready' : 'Not Trained'}</div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-2">{modelInfo?.num_people || 0}</div>
              <div className="text-sm font-semibold text-gray-700">People</div>
              <div className="text-xs text-gray-500">{modelInfo?.num_faces || 0} faces</div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-2">
                89%
              </div>
              <div className="text-sm font-semibold text-gray-700">Accuracy</div>
              <div className="text-xs text-gray-500">Estimated</div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl mb-2">{isStreaming ? '📹' : '📷'}</div>
              <div className="text-sm font-semibold text-gray-700">Camera</div>
              <div className="text-xs text-gray-500">{isStreaming ? `${fps} FPS` : 'Inactive'}</div>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-3 mb-6 flex-wrap">
          <button
            onClick={() => setActiveTab('recognize')}
            className={`px-8 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'recognize'
                ? 'bg-violet-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
             Recognize
          </button>
          <button
            onClick={() => setActiveTab('camera')}
            className={`px-8 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'camera'
                ? 'bg-violet-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
             Live analyze
          </button>
          <button
            onClick={() => setActiveTab('info')}
            className={`px-8 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'info'
                ? 'bg-violet-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            Database Info
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-lg mb-6">
            <p className="font-semibold">Error</p>
            <p>{error}</p>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          {activeTab === 'recognize' && (
            <>
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">Upload Image</h2>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageSelect}
                  accept="image/*"
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full bg-violet-700 text-white py-4 rounded-xl font-semibold hover:cursor-pointer transition shadow-lg mb-4"
                >
                   Analyze Image
                </button>

                <button
                  onClick={() => setShowAddModal(true)}
                  className="w-full bg-violet-700 text-white py-4 rounded-xl font-semibold hover:cursor-pointer transition shadow-lg mb-4"
                >
                   Add Person to Database
                </button>

                {preview && (
                  <div className="mt-6">
                    <div className="relative w-full rounded-xl shadow-lg mb-4" style={{ paddingTop: '56.25%' }}>
                      <Image
                        src={preview}
                        alt="Preview"
                        fill
                        unoptimized
                        style={{ objectFit: 'cover ' }}
                        className="rounded-xl"
                      />
                    </div>
                    
                    <button
                      onClick={recognizeFace}
                      disabled={loading || !modelInfo?.trained}
                      className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-4 rounded-xl font-semibold hover:from-green-600 hover:to-emerald-700 transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? ' Recognizing...' : ' Recognize Faces'}
                    </button>

                    {!modelInfo?.trained && (
                      <p className="text-red-500 text-sm mt-2 text-center">
                         Please train the model first
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">Results</h2>

                {results ? (
                  <div className="space-y-4">
                    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 p-5 rounded-xl border-2 border-indigo-200">
                      <p className="text-xl font-bold text-gray-800">
                         Faces: {results.faces_found}
                      </p>
                    </div>

                    {results.results.map((face, idx) => (
                      <div
                        key={idx}
                        className={`p-5 rounded-xl border-2 ${
                          face.name === 'Unknown'
                            ? 'bg-red-50 border-red-300'
                            : 'bg-green-50 border-green-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="text-3xl">
                            {face.name === 'Unknown' ? '❓' : '✓'}
                          </div>
                          <div>
                            <p className="font-bold text-2xl text-gray-800">
                              {face.name}
                            </p>
                            <p className="text-sm text-gray-600">
                              Position: ({face.location.left}, {face.location.top})
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}

          
                  </div>
                ) : (
                  <div className="text-center text-gray-400 py-20">
                    <div className="text-6xl mb-4">🔍</div>
                    <p className="text-lg">Upload an image to begin</p>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'camera' && (
            <div className="md:col-span-2 space-y-6">
              <div className="bg-white rounded-2xl shadow-xl p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-2xl font-bold text-gray-800">📹 Live Detection</h2>
                  
                  <button
                    onClick={isStreaming ? stopCamera : startCamera}
                    disabled={!modelInfo?.trained}
                    className={`px-6 py-3 rounded-xl font-semibold transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${
                      isStreaming
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    }`}
                  >
                    {isStreaming ? '⏹ Stop Camera' : ' Start Camera'}
                  </button>
                </div>

                {!modelInfo?.trained && (
                  <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4 rounded">
                    <p className="text-yellow-800 font-semibold"> Model not trained yet</p>
                    <p className="text-yellow-700 text-sm">Please train the model before using live detection</p>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-4 mb-4">
                  
                  
                  <div className="bg-green-50 p-4 rounded-xl border-2 border-green-200">
                    <div className="text-2xl font-bold text-green-600">{faces.length}</div>
                    <div className="text-sm text-gray-700 font-semibold">Detected</div>
                  </div>
                  
                  <div className="bg-purple-50 p-4 rounded-xl border-2 border-purple-200">
                    <div className="text-2xl font-bold text-purple-600">
                      {faces.filter(f => f.name !== 'Unknown').length}
                    </div>
                    <div className="text-sm text-gray-700 font-semibold">Identified</div>
                  </div>

                  <div className="bg-orange-50 p-4 rounded-xl border-2 border-orange-200">
                    <div className="text-2xl font-bold text-orange-600">{detectionStats.total}</div>
                    <div className="text-sm text-gray-700 font-semibold">Total Logs</div>
                  </div>
                </div>

                <div className="relative bg-black rounded-xl overflow-hidden mb-4" style={{ aspectRatio: '16/9' }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)' }}
                  />
                  
                  <canvas
                    ref={streamCanvasRef}
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)' }}
                  />

                  {!isStreaming && (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75">
                      <div className="text-center text-white">
                        <div className="text-6xl mb-4">📷</div>
                        <p className="text-xl font-semibold">Click Start Camera to begin</p>
                      </div>
                    </div>
                  )}
                </div>

                {isStreaming && faces.length > 0 && (
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h3 className="font-bold text-lg mb-3 text-gray-800">Currently Detected:</h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {faces.map((face, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-lg border-2 ${
                            face.name === 'Unknown'
                              ? 'bg-red-50 border-red-300'
                              : 'bg-green-50 border-green-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <div className="text-2xl">
                              {face.name === 'Unknown' ? '❓' : '✓'}
                            </div>
                            <div>
                              <div className="font-bold text-gray-800">{face.name}</div>
                              <div className="text-xs text-gray-600">
                                {face.location.left}, {face.location.top}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="md:col-span-2">
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">ℹ️ System Info</h2>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-5 rounded-xl border-2 border-green-200">
                      <h3 className="font-bold text-lg mb-3 text-gray-800">Model Stats</h3>
                      <div className="space-y-2 text-sm text-gray-700">
                        <p><span className="font-semibold">Status:</span> {modelInfo?.trained ? '✅ Trained' : '❌ Not Trained'}</p>
                        <p><span className="font-semibold">People:</span> {modelInfo?.num_people || 0}</p>
                        <p><span className="font-semibold">Faces:</span> {modelInfo?.num_faces || 0}</p>
                        <p><span className="font-semibold">Accuracy:</span> {modelInfo?.accuracy || 'N/A'}%</p>
                      </div>
                    </div>

                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-5 rounded-xl border-2 border-blue-200">
                      <h3 className="font-bold text-lg mb-3 text-gray-800">Technology</h3>
                      <div className="space-y-2 text-sm text-gray-700">
                        <p><span className="font-semibold">Backend:</span> Flask + face_recognition</p>
                        <p><span className="font-semibold">Model:</span> dlib face recognition</p>
                        <p><span className="font-semibold">Dataset:</span> LFW</p>
                        <p><span className="font-semibold">Embeddings:</span> 128-d vectors</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-6 rounded-xl border-2 border-purple-200">
                    <h3 className="font-bold text-lg mb-4 text-gray-800">Quick Start</h3>
                    <div className="space-y-3 text-sm">
                      <div className="bg-white p-3 rounded-lg">
                        <p className="font-semibold mb-1 text-gray-800">1. Add People</p>
                        <p className="text-xs text-gray-600">Click Add Person to Database</p>
                      </div>
                      <div className="bg-white p-3 rounded-lg">
                        <p className="font-semibold mb-1 text-gray-800">2. Recognize</p>
                        <p className="text-xs text-gray-600">Upload images or use live camera</p>
                      </div>
                    </div>
                  </div>
                </div>

                {modelInfo?.trained && modelInfo?.people && modelInfo.people.length > 0 && (
                  <div className="mt-6 bg-gradient-to-r from-indigo-50 to-purple-50 p-6 rounded-xl border-2 border-indigo-200">
                    <h3 className="font-bold text-lg mb-4 text-gray-800">
                      Registered People ({modelInfo.people.length})
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-h-96 overflow-y-auto">
                      {modelInfo.people.map((person, idx) => (
                        <div
                          key={idx}
                          className="bg-white p-3 rounded-lg border border-purple-200 flex items-center gap-2"
                        >
                          <div className="w-8 h-8 bg-purple-200 rounded-full flex items-center justify-center text-sm">
                            👤
                          </div>
                          <span className="text-sm font-semibold text-gray-700 truncate">{person}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FIXED: Add Person Modal - Only shows when button clicked */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full">
            <h3 className="text-2xl font-bold mb-4 text-gray-800"> Add Person to Database</h3>
            
            <div className="mb-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Person Name *
              </label>
              <input
                type="text"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                placeholder="Enter name (e.g., John_Doe)"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-gray-800"
                autoFocus
              />
              <p className="text-xs text-gray-500 mt-1">
                Use underscores for spaces (e.g., John_Doe)
              </p>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Photo *
              </label>
              
              <input
                type="file"
                ref={addPersonInputRef}
                onChange={handleAddPersonImageSelect}
                accept="image/*"
                className="hidden"
              />
              
              <button
                onClick={() => addPersonInputRef.current?.click()}
                className="w-full px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-semibold hover:from-purple-600 hover:to-pink-600 transition"
              >
                 Choose Image
              </button>

              {/* FIXED: Show preview with validation feedback */}
              {newPersonPreview && (
                <>
                  <div className="mt-2">
                    <p className="text-xs text-green-600 flex items-center gap-1">
                      <span>✓</span> Image selected
                    </p>
                  </div>
                  
                  <div className="mt-3 relative w-full rounded-lg overflow-hidden" style={{ paddingTop: '75%' }}>
                    <Image
                      src={newPersonPreview}
                      alt="Preview"
                      fill
                      unoptimized
                      style={{ objectFit: 'cover' }}
                      className="rounded-lg"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewPersonName('');
                  setNewPersonImage(null);
                  setNewPersonPreview(null);
                }}
                className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition"
                disabled={addingPerson}
              >
                Cancel
              </button>
              <button
                onClick={handleAddPerson}
                disabled={addingPerson || !newPersonName.trim() || !newPersonImage}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-lg font-semibold hover:from-blue-600 hover:to-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {addingPerson ? ' Adding...' : ' Add Person'}
              </button>
            </div>

            <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-xs text-blue-800">
                <span className="font-semibold"> Tip:</span> Make sure the face is clearly visible and well-lit for best results
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}