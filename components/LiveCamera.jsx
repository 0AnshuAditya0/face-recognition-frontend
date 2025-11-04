import { useState, useRef, useEffect } from 'react';
import axios from 'axios';

export default function LiveCamera({ apiUrl, modelInfo }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [faces, setFaces] = useState([]);
  const [fps, setFps] = useState(0);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [detectionStats, setDetectionStats] = useState({ total: 0, unique: 0 });
  const streamIntervalRef = useRef(null);
  const [showAddFaceModal, setShowAddFaceModal] = useState(false);
  const [selectedFace, setSelectedFace] = useState(null);
  const [newFaceName, setNewFaceName] = useState('');
  const [addingFace, setAddingFace] = useState(false);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  
  useEffect(() => {
    let statsInterval;
    const poll = async () => {
      try {
        await fetchStats();
      } catch {}
    };
    if (isStreaming) {
      poll();
      statsInterval = setInterval(poll, 1000);
    }
    return () => {
      if (statsInterval) clearInterval(statsInterval);
    };
  }, [isStreaming]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsStreaming(true);
        
        
        videoRef.current.onloadedmetadata = () => {
          startFaceDetection();
        };
      }
    } catch (error) {
      alert('Error accessing camera: ' + error.message);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    
    if (streamIntervalRef.current) {
      clearInterval(streamIntervalRef.current);
    }
    
    setIsStreaming(false);
    setFaces([]);
  };

  const startFaceDetection = () => {
    let frameCount = 0;
    let lastTime = Date.now();

    const detectFaces = async () => {
      if (!videoRef.current || !canvasRef.current) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');

      
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      
      const imageData = canvas.toDataURL('image/jpeg', 0.7);

      try {
        const response = await axios.post(`${apiUrl}/recognize-stream`, {
          image: imageData
        }, {
          headers: { 'Content-Type': 'application/json' }
        });

        if (response.data.success) {
          const detectedFaces = response.data.faces || [];
          setFaces(detectedFaces);

        
          drawFaceOverlays(ctx, detectedFaces);

          
          frameCount++;
          const now = Date.now();
          if (now - lastTime >= 1000) {
            setFps(frameCount);
            frameCount = 0;
            lastTime = now;
          }
        }
      } catch (error) {
        console.error('Detection error:', error);
      }
    };

    // Run detection every 500ms (2 FPS) for better performance
    streamIntervalRef.current = setInterval(detectFaces, 500);
  };

  const drawFaceOverlays = (ctx, detectedFaces) => {
    detectedFaces.forEach(face => {
      const { top, right, bottom, left } = face.location;
      const width = right - left;
      const height = bottom - top;

      // Draw bounding box
      ctx.strokeStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
      ctx.lineWidth = 3;
      ctx.strokeRect(left, top, width, height);

      // Draw corner accents (cyberpunk style)
      const cornerSize = 20;
      ctx.lineWidth = 4;
      
      // Top-left
      ctx.beginPath();
      ctx.moveTo(left, top + cornerSize);
      ctx.lineTo(left, top);
      ctx.lineTo(left + cornerSize, top);
      ctx.stroke();

      // Top-right
      ctx.beginPath();
      ctx.moveTo(right - cornerSize, top);
      ctx.lineTo(right, top);
      ctx.lineTo(right, top + cornerSize);
      ctx.stroke();

      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(left, bottom - cornerSize);
      ctx.lineTo(left, bottom);
      ctx.lineTo(left + cornerSize, bottom);
      ctx.stroke();

      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(right - cornerSize, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, bottom - cornerSize);
      ctx.stroke();

      // Draw label background with solid color
      const label = face.name === 'Unknown' ? `Unknown (${face.confidence}%)` : `✓ ${face.name} (${face.confidence}%)`;
      ctx.font = 'bold 16px Arial';
      const textWidth = ctx.measureText(label).width;
      
      ctx.fillStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
      ctx.fillRect(left, top - 35, textWidth + 16, 35);

      // Draw label text
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, left + 8, top - 12);

      // Draw facial landmarks if enabled
      if (showLandmarks && face.landmarks) {
        drawLandmarks(ctx, face.landmarks);
      }

      // Draw scan line effect
      ctx.strokeStyle = face.name === 'Unknown' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)';
      ctx.lineWidth = 2;
      const scanY = top + ((Date.now() % 2000) / 2000) * height;
      ctx.beginPath();
      ctx.moveTo(left, scanY);
      ctx.lineTo(right, scanY);
      ctx.stroke();
    });
  };

  const drawLandmarks = (ctx, landmarks) => {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;

    // Draw each landmark group
    const groups = ['left_eye', 'right_eye', 'nose_tip', 'top_lip', 'bottom_lip', 'chin'];
    
    groups.forEach(group => {
      if (landmarks[group]) {
        landmarks[group].forEach((point, idx) => {
          // Draw points
          ctx.beginPath();
          ctx.arc(point[0], point[1], 2, 0, 2 * Math.PI);
          ctx.fill();

          // Draw connecting lines
          if (idx > 0 && landmarks[group][idx - 1]) {
            ctx.beginPath();
            ctx.moveTo(landmarks[group][idx - 1][0], landmarks[group][idx - 1][1]);
            ctx.lineTo(point[0], point[1]);
            ctx.stroke();
          }
        });
      }
    });
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${apiUrl}/database/stats`);
      if (response.data.success) {
        setDetectionStats({
          total: response.data.stats.total || 0,
          unique: response.data.stats.unique_people || 0
        });
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleAddFaceClick = (face) => {
    setSelectedFace(face);
    setNewFaceName(face.name === 'Unknown' ? '' : face.name);
    setShowAddFaceModal(true);
  };

  const handleAddFaceToDatabase = async () => {
    if (!newFaceName.trim()) {
      alert('Please enter a name');
      return;
    }

    setAddingFace(true);
    try {
      const canvas = canvasRef.current;
      const imageData = canvas.toDataURL('image/jpeg', 0.9);

      const response = await axios.post(`${apiUrl}/add-face-from-camera`, {
        name: newFaceName.trim(),
        image: imageData
      }, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.data.success) {
        alert(`✓ Successfully added ${newFaceName} to database!`);
        setShowAddFaceModal(false);
        setNewFaceName('');
        setSelectedFace(null);
      }
    } catch (error) {
      alert('Error adding face: ' + (error.response?.data?.error || error.message));
    } finally {
      setAddingFace(false);
    }
  };

  if (!modelInfo?.trained) {
    return (
      <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
        <div className="text-6xl mb-4">⚠️</div>
        <h3 className="text-xl font-bold text-gray-800 mb-2">Model Not Trained</h3>
        <p className="text-gray-600">Please train the model before using live camera detection.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800">📹 Live Camera Detection</h2>
          
          <div className="flex gap-3">
            {!isStreaming ? (
              <button
                onClick={startCamera}
                className="px-6 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition shadow-lg"
              >
                🎥 Start Camera
              </button>
            ) : (
              <button
                onClick={stopCamera}
                className="px-6 py-3 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition shadow-lg"
              >
                ⏹️ Stop Camera
              </button>
            )}
            
            <button
              onClick={() => setShowLandmarks(!showLandmarks)}
              className={`px-6 py-3 rounded-xl font-semibold transition shadow-lg ${
                showLandmarks
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {showLandmarks ? '👁️ Hide Landmarks' : '👁️ Show Landmarks'}
            </button>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-blue-50 p-4 rounded-xl border-2 border-blue-200">
            <div className="text-2xl font-bold text-blue-600">{fps}</div>
            <div className="text-sm text-gray-700 font-semibold">FPS</div>
          </div>
          
          <div className="bg-green-50 p-4 rounded-xl border-2 border-green-200">
            <div className="text-2xl font-bold text-green-600">{faces.length}</div>
            <div className="text-sm text-gray-700 font-semibold">Faces Detected</div>
          </div>
          
          <div className="bg-purple-50 p-4 rounded-xl border-2 border-purple-200">
            <div className="text-2xl font-bold text-purple-600">{detectionStats.total}</div>
            <div className="text-sm text-gray-700 font-semibold">Total Detections</div>
          </div>
          
          <div className="bg-orange-50 p-4 rounded-xl border-2 border-orange-200">
            <div className="text-2xl font-bold text-orange-600">{detectionStats.unique}</div>
            <div className="text-sm text-gray-700 font-semibold">Unique People</div>
          </div>
        </div>
      </div>

      {/* Video Feed */}
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <div className="relative bg-black rounded-xl overflow-hidden" style={{ aspectRatio: '16/9' }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
          
          <canvas
            ref={canvasRef}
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
      </div>

      {/* Detected Faces List */}
      {isStreaming && faces.length > 0 && (
        <div className="bg-white rounded-2xl shadow-xl p-6">
          <h3 className="text-xl font-bold mb-4 text-gray-800">🎭 Currently Detected</h3>
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {faces.map((face, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-xl border-2 ${
                  face.name === 'Unknown'
                    ? 'bg-red-50 border-red-300'
                    : 'bg-green-50 border-green-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="text-2xl">
                      {face.name === 'Unknown' ? '❓' : '✓'}
                    </div>
                    <div className="font-bold text-lg">{face.name}</div>
                  </div>
                  {face.name !== 'Unknown' && (
                    <div className="text-xs bg-white px-2 py-1 rounded-full font-semibold text-green-600">
                      Identified
                    </div>
                  )}
                </div>
                
                <div className="text-sm text-gray-700">
                  <div className="font-semibold">Confidence: {face.confidence}%</div>
                  <div className="mt-1">
                    Position: ({face.location.left}, {face.location.top})
                  </div>
                </div>

                <button
                  onClick={() => handleAddFaceClick(face)}
                  className="mt-3 w-full px-3 py-2 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 transition text-sm"
                >
                  ➕ Add to Database
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Face Modal */}
      {showAddFaceModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold mb-4 text-gray-800">Add Face to Database</h3>
            
            <div className="mb-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Person Name
              </label>
              <input
                type="text"
                value={newFaceName}
                onChange={(e) => setNewFaceName(e.target.value)}
                placeholder="Enter name..."
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddFaceModal(false);
                  setNewFaceName('');
                  setSelectedFace(null);
                }}
                className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition"
                disabled={addingFace}
              >
                Cancel
              </button>
              <button
                onClick={handleAddFaceToDatabase}
                disabled={addingFace || !newFaceName.trim()}
                className="flex-1 px-4 py-3 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {addingFace ? '⏳ Adding...' : '✓ Add Face'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}