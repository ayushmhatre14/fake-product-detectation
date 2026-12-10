import { useEffect, useId, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

export function extractProductId(rawText) {
  const text = String(rawText || "").trim();
  const match = text.match(/0x[0-9a-fA-F]{64}/);
  return match ? match[0].toLowerCase() : "";
}

export default function QrScannerBox({ onScan }) {
  const regionId = useId().replace(/:/g, "");
  const fileRegionId = `${regionId}-file`;
  const [scanning, setScanning] = useState(false);
  const [decodingFile, setDecodingFile] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!scanning) return;

    const scanner = new Html5Qrcode(regionId);
    let active = true;

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const id = extractProductId(decodedText);
          if (id && active) {
            setScanning(false);
            onScan(id, decodedText);
          }
        },
        () => {
          // Ignore per-frame decode misses
        }
      )
      .catch((err) => {
        if (active) {
          setError(err?.message || "Unable to access camera");
          setScanning(false);
        }
      });

    return () => {
      active = false;
      if (scanner.isScanning) {
        scanner.stop().catch(() => {});
      }
    };
  }, [scanning, regionId, onScan]);

  async function decodeImageFile(file) {
    if (!file) return;
    setError("");
    setDecodingFile(true);
    setScanning(false);

    const fileScanner = new Html5Qrcode(fileRegionId);
    try {
      const decodedText = await fileScanner.scanFile(file, false);
      const id = extractProductId(decodedText);
      if (!id) {
        setError("QR code does not contain a valid 32-byte product ID.");
        return;
      }
      onScan(id, decodedText);
    } catch {
      setError("Could not detect a valid QR code in that image.");
    } finally {
      setDecodingFile(false);
      try {
        fileScanner.clear();
      } catch {
        // Ignore cleanup errors when element was not rendered
      }
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      decodeImageFile(file);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      decodeImageFile(file);
    }
  }

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="rounded-lg border border-slate-200 bg-slate-50 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">
          QR Camera or Image Upload
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500">
            {decodingFile ? "Reading Image..." : "Upload QR Image"}
            <input
              type="file"
              accept="image/*"
              disabled={decodingFile}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setError("");
              setScanning((prev) => !prev);
            }}
            className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
          >
            {scanning ? "Stop Camera" : "Start Camera"}
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Upload or drag & drop a downloaded QR PNG/JPG image, or scan live with your camera.
      </p>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      <div
        id={regionId}
        className={`mt-3 overflow-hidden rounded border border-dashed border-slate-300 bg-white ${
          scanning ? "min-h-[240px]" : "hidden"
        }`}
      />
      <div id={fileRegionId} className="hidden" />
    </div>
  );
}
