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
  const [datasetInfo, setDatasetInfo] = useState(null);
  const [training, setTraining] = useState(false);
  const [activeTab, setActiveTab] = useState('recognize');
  
  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);

  const API_URL = 'http://localhost:5000/api';

  useEffect(() => {
    fetchModelInfo();
    fetchDatasetInfo();
  }, []);

  const fetchModelInfo = async () => {
    try {
      const response = await axios.get(`${API_URL}/model-info`);
      setModelInfo(response.data);
    } catch (err) {
      console.error('Failed to fetch model info:', err);
    }
  };

  const fetchDatasetInfo = async () => {
    try {
      const response = await axios.get(`${API_URL}/dataset-info`);
      setDatasetInfo(response.data);
    } catch (err) {
      console.error('Failed to fetch dataset info:', err);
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

  const trainModel = async () => {
    setTraining(true);
    setError(null);

    try {
      const response = await axios.post(`${API_URL}/train`);
      
      if (response.data.success) {
        alert('Model trained successfully! ✓');
        setModelInfo({
          trained: true,
          ...response.data.stats
        });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Training failed');
    } finally {
      setTraining(false);
    }
  };

  const retrainModel = async () => {
    if (!confirm('Are you sure you want to retrain the model? This will replace the current model.')) {
      return;
    }

    setTraining(true);
    setError(null);

    try {
      const response = await axios.post(`${API_URL}/retrain`);
      
      if (response.data.success) {
        alert('Model retrained successfully! ✓');
        fetchModelInfo();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Retraining failed');
    } finally {
      setTraining(false);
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
      const response = await axios.post(`${API_URL}/recognize`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setResults(response.data);
      drawBoundingBoxes(response.data.results);
    } catch (err) {
      setError(err.response?.data?.error || 'Recognition failed');
    } finally {
      setLoading(false);
    }
  };

  const drawBoundingBoxes = (faces) => {
    if (!canvasRef.current || !preview) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      faces.forEach(face => {
        const { top, right, bottom, left } = face.location;
        
        ctx.strokeStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
        ctx.lineWidth = 4;
        ctx.strokeRect(left, top, right - left, bottom - top);

        ctx.fillStyle = face.name === 'Unknown' ? '#ef4444' : '#10b981';
        const label = `${face.name} (${face.confidence}%)`;
        ctx.font = 'bold 18px Arial';
        const textWidth = ctx.measureText(label).width;
        ctx.fillRect(left, top - 30, textWidth + 15, 30);

        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, left + 7, top - 8);
      });
    };

    img.src = preview;
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-indigo-50 via-purple-50 to-pink-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-6xl font-bold bg-linear-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-3">
            🎭 Face Recognition System
          </h1>
          <p className="text-gray-600 text-lg">
            Train your model and recognize faces with AI
          </p>
        </div>

        {/* Status Bar */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <div className="grid md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-3xl mb-2">
                {modelInfo?.trained ? '✅' : '❌'}
              </div>
              <div className="text-sm font-semibold text-gray-700">Model Status</div>
              <div className="text-xs text-gray-500">
                {modelInfo?.trained ? 'Trained' : 'Not Trained'}
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-indigo-600 mb-2">
                {modelInfo?.num_people || 0}
              </div>
              <div className="text-sm font-semibold text-gray-700">People</div>
              <div className="text-xs text-gray-500">
                {modelInfo?.num_faces || 0} face encodings
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600 mb-2">
                {modelInfo?.accuracy ? `${modelInfo.accuracy.toFixed(1)}%` : 'N/A'}
              </div>
              <div className="text-sm font-semibold text-gray-700">Accuracy</div>
              <div className="text-xs text-gray-500">Validation score</div>
            </div>
            
            <div className="text-center">
              <div className="text-3xl mb-2">
                {datasetInfo?.train_exists ? '📁' : '❌'}
              </div>
              <div className="text-sm font-semibold text-gray-700">Dataset</div>
              <div className="text-xs text-gray-500">
                {datasetInfo?.people_count || 0} classes
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex justify-center gap-3 mb-6">
          <button
            onClick={() => setActiveTab('recognize')}
            className={`px-8 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'recognize'
                ? 'bg-linear-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            🔍 Recognize
          </button>
          <button
            onClick={() => setActiveTab('train')}
            className={`px-8 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'train'
                ? 'bg-linear-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            🧠 Train Model
          </button>
          <button
            onClick={() => setActiveTab('info')}
            className={`px-8 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'info'
                ? 'bg-linear-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            ℹ️ Info
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-lg mb-6">
            <p className="font-semibold">Error</p>
            <p>{error}</p>
          </div>
        )}

        {/* Content Area */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Left Panel */}
          {activeTab === 'recognize' && (
            <>
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">
                  Upload Image
                </h2>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageSelect}
                  accept="image/*"
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full bg-linear-to-r from-indigo-500 to-purple-600 text-white py-4 rounded-xl font-semibold hover:from-indigo-600 hover:to-purple-700 transition shadow-lg mb-4"
                >
                  📷 Choose Image
                </button>

                {preview && (
                  <div className="mt-6">
                    <Image
                      src={preview}
                      alt="Preview"
                      width={500}
                      height={300}
                      className="w-full rounded-xl shadow-lg mb-4"
                    />
                    
                    <button
                      onClick={recognizeFace}
                      disabled={loading || !modelInfo?.trained}
                      className="w-full bg-linear-to-r from-green-500 to-emerald-600 text-white py-4 rounded-xl font-semibold hover:from-green-600 hover:to-emerald-700 transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? '⏳ Recognizing...' : '🎯 Recognize Faces'}
                    </button>

                    {!modelInfo?.trained && (
                      <p className="text-red-500 text-sm mt-2 text-center">
                        ⚠️ Please train the model first
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Results Panel */}
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">
                  Recognition Results
                </h2>

                {results ? (
                  <div className="space-y-4">
                    <div className="bg-linear-to-r from-indigo-50 to-purple-50 p-5 rounded-xl border-2 border-indigo-200">
                      <p className="text-xl font-bold text-gray-800">
                        🎯 Faces Detected: {results.faces_found}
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
                        <p className="font-bold text-xl mb-1">
                          {face.name === 'Unknown' ? '❓' : '✓'} {face.name}
                        </p>
                        <p className="text-gray-700 font-semibold">
                          Confidence: {face.confidence}%
                        </p>
                        <div className="mt-2 bg-white bg-opacity-50 rounded p-2 text-xs">
                          <p>Position: ({face.location.left}, {face.location.top})</p>
                        </div>
                      </div>
                    ))}

                    <div className="mt-6">
                      <p className="text-sm font-semibold text-gray-700 mb-2">
                        Annotated Image:
                      </p>
                      <canvas
                        ref={canvasRef}
                        className="w-full rounded-xl shadow-lg border-2 border-gray-200"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-gray-400 py-20">
                    <div className="text-6xl mb-4">🤔</div>
                    <p className="text-lg">
                      Upload an image and click Recognize Faces
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Train Tab */}
          {activeTab === 'train' && (
            <>
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">
                  🧠 Train Model
                </h2>

                <div className="space-y-4">
                  <div className="bg-blue-50 p-5 rounded-xl border-2 border-blue-200">
                    <h3 className="font-bold text-lg mb-2">Dataset Status</h3>
                    <p className="text-sm text-gray-700">
                      Training data: {datasetInfo?.train_exists ? '✅ Found' : '❌ Not Found'}
                    </p>
                    <p className="text-sm text-gray-700">
                      Validation data: {datasetInfo?.val_exists ? '✅ Found' : '❌ Not Found'}
                    </p>
                    <p className="text-sm text-gray-700 mt-2">
                      Classes: {datasetInfo?.people_count || 0}
                    </p>
                  </div>

                  {datasetInfo?.people && datasetInfo.people.length > 0 && (
                    <div className="bg-purple-50 p-5 rounded-xl border-2 border-purple-200">
                      <h3 className="font-bold text-lg mb-3">People in Dataset</h3>
                      <div className="flex flex-wrap gap-2">
                        {datasetInfo.people.map((person, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-white rounded-full text-sm font-semibold text-gray-700 border border-gray-200"
                          >
                            {person}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    onClick={trainModel}
                    disabled={training || !datasetInfo?.train_exists}
                    className="w-full bg-linear-to-r from-green-500 to-emerald-600 text-white py-5 rounded-xl font-bold text-lg hover:from-green-600 hover:to-emerald-700 transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {training ? '⏳ Training... Please wait' : '🚀 Start Training'}
                  </button>

                  {modelInfo?.trained && (
                    <button
                      onClick={retrainModel}
                      disabled={training}
                      className="w-full bg-linear-to-r from-orange-500 to-red-600 text-white py-5 rounded-xl font-bold text-lg hover:from-orange-600 hover:to-red-700 transition shadow-lg disabled:opacity-50"
                    >
                      {training ? '⏳ Retraining...' : '🔄 Retrain Model'}
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">
                  📚 Instructions
                </h2>

                <div className="space-y-4 text-gray-700">
                  <div className="bg-linear-to-r from-blue-50 to-indigo-50 p-4 rounded-lg">
                    <h3 className="font-bold mb-2">1. Prepare Dataset</h3>
                    <p className="text-sm">
                      Place your training images in the <code className="bg-white px-2 py-1 rounded">dataset/train/</code> folder
                    </p>
                  </div>

                  <div className="bg-linear-to-r from-purple-50 to-pink-50 p-4 rounded-lg">
                    <h3 className="font-bold mb-2">2. Organize by Person</h3>
                    <p className="text-sm">
                      Create a folder for each person with their images inside
                    </p>
                  </div>

                  <div className="bg-linear-to-r from-green-50 to-emerald-50 p-4 rounded-lg">
                    <h3 className="font-bold mb-2">3. Train Model</h3>
                    <p className="text-sm">
                      Click Start Training to build your face recognition model
                    </p>
                  </div>

                  <div className="bg-linear-to-r from-orange-50 to-red-50 p-4 rounded-lg">
                    <h3 className="font-bold mb-2">4. Recognize Faces</h3>
                    <p className="text-sm">
                      Upload test images to recognize the trained faces
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Info Tab */}
          {activeTab === 'info' && (
            <div className="md:col-span-2">
              <div className="bg-white rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">
                  ℹ️ Model Information
                </h2>

                {modelInfo?.trained ? (
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="bg-linear-to-r from-green-50 to-emerald-50 p-5 rounded-xl border-2 border-green-200">
                        <h3 className="font-bold text-lg mb-3">Training Stats</h3>
                        <div className="space-y-2 text-sm">
                          <p><span className="font-semibold">Total Faces:</span> {modelInfo.num_faces}</p>
                          <p><span className="font-semibold">People:</span> {modelInfo.num_people}</p>
                          <p><span className="font-semibold">Accuracy:</span> {modelInfo.accuracy ? `${modelInfo.accuracy.toFixed(2)}%` : 'N/A'}</p>
                          <p><span className="font-semibold">Trained:</span> {new Date(modelInfo.training_date).toLocaleString()}</p>
                        </div>
                      </div>

                      <div className="bg-linear-to-r from-blue-50 to-indigo-50 p-5 rounded-xl border-2 border-blue-200">
                        <h3 className="font-bold text-lg mb-3">People Recognized</h3>
                        <div className="flex flex-wrap gap-2">
                          {modelInfo.people?.map((person, idx) => (
                            <span
                              key={idx}
                              className="px-4 py-2 bg-white rounded-lg text-sm font-semibold text-gray-700 border border-gray-200"
                            >
                              👤 {person}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="bg-linear-to-r from-purple-50 to-pink-50 p-6 rounded-xl border-2 border-purple-200">
                      <h3 className="font-bold text-lg mb-4">System Details</h3>
                      <div className="space-y-3 text-sm">
                        <div className="bg-white p-3 rounded-lg">
                          <p className="font-semibold text-gray-700">Algorithm</p>
                          <p className="text-gray-600">Face Recognition (dlib)</p>
                        </div>
                        <div className="bg-white p-3 rounded-lg">
                          <p className="font-semibold text-gray-700">Encoding Dimension</p>
                          <p className="text-gray-600">128-d face embeddings</p>
                        </div>
                        <div className="bg-white p-3 rounded-lg">
                          <p className="font-semibold text-gray-700">Matching Tolerance</p>
                          <p className="text-gray-600">0.6 (default)</p>
                        </div>
                        <div className="bg-white p-3 rounded-lg">
                          <p className="font-semibold text-gray-700">Model Status</p>
                          <p className="text-green-600 font-semibold">✓ Ready</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-20 text-gray-400">
                    <div className="text-6xl mb-4">🤖</div>
                    <p className="text-xl font-semibold mb-2">No Model Trained Yet</p>
                    <p>Please train your model first to see information</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}