import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-pink-200 flex items-center">
      <div className="max-w-5xl mx-auto px-6 py-16">
        <div className="text-center">
          <h1 className="text-5xl md:text-6xl font-extrabold bg-clip-text text-purple-500 ">
            Face Recognition System
          </h1>
          <p className="mt-4 text-lg md:text-xl text-gray-600">
            Real-time face detection and recognition with a modern UI.
          </p>
          <div className="mt-8 flex items-center justify-center gap-4">
            <Link
              href="./landing"
              className="px-8 py-4 rounded-xl font-semibold text-white bg-pink-500 shadow-lg hover:from-purple-600 hover:to-pink-600 transition"
            >
              Open App
            </Link>
           
          </div>
        </div>

        <div className="mt-16 grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border-2 border-indigo-100">
            <div className="text-3xl mb-2"></div>
            <h3 className="font-bold text-lg text-gray-800">Live Detection</h3>
            <p className="text-gray-600 mt-1 text-sm">
              Stream from your camera and see real-time face boxes and names.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border-2 border-pink-100">
            
            <h3 className="font-bold text-lg text-gray-800">Smart Recognition</h3>
            <p className="text-gray-600 mt-1 text-sm">
              Upload images and get accurate predictions with confidence.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border-2 border-purple-100">
            
            <h3 className="font-bold text-lg text-gray-800">Stats</h3>
            <p className="text-gray-600 mt-1 text-sm">
              Track total detections and unique people identified.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
