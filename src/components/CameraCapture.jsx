import { useEffect, useRef, useState } from 'react';

const CameraCapture = ({ onCapture }) => {
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);

  const [stream, setStream] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [error, setError] = useState(null);

  const to224Square = (source) => {
    const canvas = document.createElement('canvas');
    canvas.width = 224;
    canvas.height = 224;
    const ctx = canvas.getContext('2d');

    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return null;

    const size = Math.min(sw, sh);
    const sx = Math.floor((sw - size) / 2);
    const sy = Math.floor((sh - size) / 2);

    ctx.drawImage(source, sx, sy, size, size, 0, 0, 224, 224);
    return canvas.toDataURL('image/jpeg', 0.9);
  };

  useEffect(() => {
    return () => {
      if (stream) stream.getTracks().forEach((track) => track.stop());
    };
  }, [stream]);

  const startCamera = async () => {
    setError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (!videoRef.current) return;
      videoRef.current.srcObject = mediaStream;
      setStream(mediaStream);
    } catch {
      setError('Camera access denied or not available.');
    }
  };

  const stopCamera = () => {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    setStream(null);
  };

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const imageBase64 = to224Square(video);
    if (!imageBase64) return;
    setCapturedImage(imageBase64);

    const imageElement = new Image();
    imageElement.src = imageBase64;
    imageElement.onload = () => onCapture({ imageElement, imageBase64 });
  };

  const onPickFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);

    // Avoid FileReader.readAsDataURL(file) for large images (can freeze the UI).
    // Decode via createImageBitmap and only generate a small 224x224 JPEG data URL.
    (async () => {
      try {
        const bitmap = await createImageBitmap(file, {
          resizeWidth: 224,
          resizeHeight: 224,
          resizeQuality: 'high',
        });

        const canvas = document.createElement('canvas');
        canvas.width = 224;
        canvas.height = 224;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, 224, 224);
        bitmap.close?.();

        const imageBase64 = canvas.toDataURL('image/jpeg', 0.9);
        setCapturedImage(imageBase64);

        const resizedElement = new Image();
        resizedElement.src = imageBase64;
        resizedElement.onload = () => onCapture({ imageElement: resizedElement, imageBase64 });
      } catch {
        setError('Failed to read the selected image.');
      }
    })();
  };

  return (
    <section className="mt-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-base font-semibold">Take a cassava leaf photo</h2>
      <p className="mt-1 text-sm text-slate-600">Use the camera or choose an image from your phone.</p>

      {error && (
        <div className="mt-4 rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-100">{error}</div>
      )}

      {!capturedImage ? (
        <>
          <div className="mt-4 overflow-hidden rounded-2xl bg-slate-900">
            <video ref={videoRef} autoPlay playsInline className="h-72 w-full object-cover" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {!stream ? (
              <button
                className="rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200"
                onClick={startCamera}
                type="button"
              >
                Start camera
              </button>
            ) : (
              <button
                className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
                onClick={stopCamera}
                type="button"
              >
                Stop camera
              </button>
            )}

            <button
              className="rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!stream}
              onClick={captureFromVideo}
              type="button"
            >
              Capture
            </button>
          </div>

          <div className="mt-3">
            <input
              accept="image/*"
              className="hidden"
              onChange={onPickFile}
              ref={fileInputRef}
              type="file"
            />
            <button
              className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              Choose from gallery
            </button>
          </div>

        </>
      ) : (
        <div className="mt-4">
          <img alt="Cassava leaf preview" className="w-full rounded-2xl object-cover ring-1 ring-slate-200" src={capturedImage} />
          <button
            className="mt-4 w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
            onClick={() => setCapturedImage(null)}
            type="button"
          >
            Retake / choose another
          </button>
        </div>
      )}
    </section>
  );
};

export default CameraCapture;
